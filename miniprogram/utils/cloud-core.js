// Shared CloudBase primitives: DB initialization, logging, timeout, error classification, and pagination.
"use strict";

const { envId } = require("./env");
const { formatUserMessage } = require("./error-catalog");
const { buildUploadLogEntry } = require("./cloud-log");

const REQUEST_TIMEOUT_MS = 4000;
const WARDROBE_QUERY_BATCH_SIZE = 20;

let db = null;

function logUpload(stage, status, itemId, startedAt = Date.now()) {
  console.log("[衣物上传]", JSON.stringify(buildUploadLogEntry(stage, status, itemId, startedAt)));
}

function resolveCloudInitEnv() {
  if (envId) {
    return envId;
  }
  if (typeof wx !== "undefined" && wx.cloud && wx.cloud.DYNAMIC_CURRENT_ENV) {
    return wx.cloud.DYNAMIC_CURRENT_ENV;
  }
  return "";
}

function init() {
  if (typeof wx === "undefined" || !wx.cloud) {
    console.warn("wx.cloud is unavailable");
    return false;
  }

  const resolvedEnv = resolveCloudInitEnv();
  logInfo("init:start", {
    requestedEnv: resolvedEnv || "DYNAMIC_CURRENT_ENV"
  });
  try {
    wx.cloud.init({
      env: resolvedEnv,
      traceUser: true
    });

    db = wx.cloud.database();
    logInfo("init:done", {
      databaseReady: !!db
    });
    return true;
  } catch (error) {
    db = null;
    console.error("[cloud] init failed", logError("init failed", error, {
      requestedEnv: resolvedEnv || "DYNAMIC_CURRENT_ENV"
    }));
    return false;
  }
}

function getDb() {
  return db;
}

function setDbForTest(nextDb) {
  db = nextDb;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getStorageSync(key) {
  try {
    return wx.getStorageSync(key);
  } catch (error) {
    return "";
  }
}

function setStorageSync(key, value) {
  try {
    wx.setStorageSync(key, value);
  } catch (error) {}
}

function maskText(value) {
  const text = String(value || "");
  if (!text) return "";
  if (text.length <= 10) return text;
  return `${text.slice(0, 6)}...${text.slice(-4)}`;
}

function serializeError(error) {
  if (!error) {
    return { message: "", errMsg: "", errCode: "", stack: "" };
  }
  return {
    message: error.message || "",
    errMsg: error.errMsg || "",
    errCode: error.errCode || "",
    stack: error.stack || ""
  };
}

function logInfo(scope, extra) {
  return {
    scope,
    env: envId || "DYNAMIC_CURRENT_ENV",
    extra: extra || {}
  };
}

function logError(scope, error, extra) {
  return {
    scope,
    env: envId || "DYNAMIC_CURRENT_ENV",
    extra: extra || {},
    error: serializeError(error)
  };
}

function isCloudPermissionDenied(error) {
  const message = String((error && (error.errMsg || error.message || error.errCode)) || "").toUpperCase();
  return message.indexOf("PERMISSION_DENIED") >= 0 || message.indexOf("-501023") >= 0;
}

function isCloudDocumentNotFound(error) {
  const message = String((error && (error.errMsg || error.message || error.errCode)) || "").toUpperCase();
  return (
    message.indexOf("CANNOT FIND DOCUMENT") >= 0 ||
    message.indexOf("DOCUMENT NOT EXISTS") >= 0 ||
    message.indexOf("DOCUMENT_NOT_EXISTS") >= 0 ||
    message.indexOf("DOCUMENT NOT FOUND") >= 0 ||
    message.indexOf("DOCUMENT_NOT_FOUND") >= 0 ||
    message.indexOf("-502005") >= 0
  );
}

function isMissingRecordError(error) {
  const message = String((error && (error.errMsg || error.message || error.errCode)) || "").toLowerCase();
  return (
    message.indexOf("not exist") >= 0 ||
    message.indexOf("does not exist") >= 0 ||
    (message.indexOf("document") >= 0 && message.indexOf("exist") >= 0) ||
    message.indexOf("不存在") >= 0
  );
}

function getCloudUpdatedCount(result) {
  if (!result || typeof result !== "object") return null;
  if (typeof result.updated === "number") return result.updated;
  if (result.stats && typeof result.stats.updated === "number") return result.stats.updated;
  return null;
}

function ensureCloudUpdateApplied(result, errorCode) {
  const updatedCount = getCloudUpdatedCount(result);
  if (updatedCount === null || updatedCount > 0) {
    return updatedCount;
  }
  const error = new Error(errorCode || "CLOUD_UPDATE_NO_DOCUMENT");
  error.code = errorCode || "CLOUD_UPDATE_NO_DOCUMENT";
  error.updatedCount = updatedCount;
  throw error;
}

function withTimeout(taskPromise, label, timeoutMs = REQUEST_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const timeoutLabel = `${label || "CLOUD_REQUEST"}_TIMEOUT`;
      console.warn("[cloud] timeout", {
        label: label || "CLOUD_REQUEST",
        timeoutLabel,
        timeoutMs
      });
      reject(new Error(timeoutLabel));
    }, timeoutMs);

    Promise.resolve(taskPromise)
      .then((result) => {
        clearTimeout(timer);
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

function getItemTimestamp(value) {
  const timestamp = new Date(value || "").getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

async function getCollectionDoc(collection, docId, timeoutLabel, options = {}) {
  const collectionName = String(options.collectionName || "").trim();
  const openId = String(options.openId || "").trim();
  const caller = String(options.caller || "").trim() || "unknown";
  const throwOnError = options.throwOnError === true;

  try {
    const response = await withTimeout(collection.doc(docId).get(), timeoutLabel);
    return response.data || null;
  } catch (error) {
    const permissionDenied = isCloudPermissionDenied(error);
    const documentNotFound = isCloudDocumentNotFound(error);
    if (documentNotFound) return null;

    console.error(
      "[cloud]",
      logError(permissionDenied ? "collectionDoc:get permission denied" : "collectionDoc:get failed", error, {
        collectionName,
        docId: maskText(docId),
        openId: maskText(openId),
        timeoutLabel,
        caller,
        permissionDenied,
        errorMessage: String((error && (error.message || error.errMsg || error.errCode)) || ""),
        errorCode: String((error && error.errCode) || ""),
        errorStack: String((error && error.stack) || "")
      })
    );

    if (throwOnError) throw error;
    return null;
  }
}

async function fetchPagedCollectionDocs(collection, filter, timeoutLabel, options = {}) {
  const result = [];
  const batchSize = Number(options.batchSize) > 0 ? Number(options.batchSize) : WARDROBE_QUERY_BATCH_SIZE;
  const orderByField = String(options.orderByField || "").trim();
  const orderByDirection = options.orderByDirection === "asc" ? "asc" : "desc";
  let offset = 0;

  while (true) {
    let query = collection.where(filter);
    if (orderByField) {
      query = query.orderBy(orderByField, orderByDirection);
    }

    const response = await withTimeout(query.skip(offset).limit(batchSize).get(), timeoutLabel);
    const list = response.data || [];
    result.push.apply(result, list);
    if (list.length < batchSize) break;
    offset += list.length;
  }

  return result;
}

function formatCloudError(error, fallback) {
  if (!error) return formatUserMessage("", fallback);
  const code = typeof error === "string" ? error : error.code || error.message || "";
  return formatUserMessage(code, fallback || (error && error.message) || "");
}

module.exports = {
  REQUEST_TIMEOUT_MS,
  WARDROBE_QUERY_BATCH_SIZE,
  init,
  getDb,
  setDbForTest,
  resolveCloudInitEnv,
  logUpload,
  clone,
  getStorageSync,
  setStorageSync,
  maskText,
  serializeError,
  logInfo,
  logError,
  isCloudPermissionDenied,
  isCloudDocumentNotFound,
  isMissingRecordError,
  getCloudUpdatedCount,
  ensureCloudUpdateApplied,
  withTimeout,
  getItemTimestamp,
  getCollectionDoc,
  fetchPagedCollectionDocs,
  formatCloudError
};
