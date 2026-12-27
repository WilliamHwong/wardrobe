// Media upload, CloudBase temp-URL caching, matting step advancement, and AI outfit matching domain.
"use strict";

const {
  logUpload,
  maskText,
  logInfo,
  logError,
  withTimeout
} = require("./cloud-core");

const WARDROBE_MATTING_WORKER_FUNCTION = "wardrobeMatting_Worker";
const AI_MATCH_OUTFIT_FUNCTION = "aiMatchOutfit";
const WARDROBE_UPLOAD_TIMEOUT_MS = 30000;
const WARDROBE_MATTING_TIMEOUT_MS = 70000;
const AI_MATCH_OUTFIT_TIMEOUT_MS = 50000;
const AVATAR_DIR = "user-avatars";
const WARDROBE_DIR = "wardrobe-items";
const WARDROBE_PREVIEW_RULE = "imageMogr2/thumbnail/720x720>/format/webp";
const TEMP_URL_CACHE_TTL_MS = 30 * 60 * 1000;

const tempUrlCache = {};

function getTempFileURL(options) {
  return new Promise((resolve, reject) => {
    wx.cloud.getTempFileURL(Object.assign({}, options, { success: resolve, fail: reject }));
  });
}

function appendProcessRule(url, rule, sourceRef = "") {
  const nextUrl = String(url || "");
  const nextRule = String(rule || "").trim();
  if (!nextUrl || !nextRule) return nextUrl;

  const refLower = String(sourceRef || nextUrl).toLowerCase().split("?")[0];
  if (nextRule === WARDROBE_PREVIEW_RULE && refLower.endsWith(".webp")) {
    return nextUrl;
  }
  if (nextUrl.indexOf(nextRule) >= 0) {
    return nextUrl;
  }
  return `${nextUrl}${nextUrl.indexOf("?") >= 0 ? "&" : "?"}${nextRule}`;
}

function getFileExtension(filePath) {
  const rawPath = String(filePath || "").split("?")[0];
  const matched = rawPath.match(/\.([a-zA-Z0-9]+)$/);
  return matched ? matched[1].toLowerCase() : "png";
}

async function uploadAvatar(filePath, openId) {
  if (!filePath) return "";
  const nextOpenId = String(openId || "").trim();
  if (!nextOpenId) throw new Error("UPLOAD_AVATAR_NO_OPENID");

  const extension = getFileExtension(filePath);
  const cloudPath = `${AVATAR_DIR}/${nextOpenId}/${Date.now()}.${extension}`;
  logInfo("avatar:upload start", { openId: maskText(nextOpenId), cloudPath });

  let result;
  try {
    result = await withTimeout(wx.cloud.uploadFile({ cloudPath, filePath }), "UPLOAD_AVATAR");
  } catch (error) {
    logError("avatar:upload failed", error, { openId: maskText(nextOpenId), cloudPath });
    throw error;
  }

  const fileID = result && result.fileID;
  if (!fileID) {
    const uploadError = new Error("UPLOAD_AVATAR_NO_FILE_ID");
    logError("avatar:upload invalid payload", uploadError, { openId: maskText(nextOpenId), cloudPath });
    throw uploadError;
  }

  logInfo("avatar:upload success", { openId: maskText(nextOpenId), cloudPath, fileID: maskText(fileID) });
  return fileID;
}

async function uploadWardrobeImage(filePath, openId, uploadId) {
  if (!filePath) return "";
  const nextOpenId = String(openId || "").trim();
  if (!nextOpenId) throw new Error("UPLOAD_WARDROBE_IMAGE_NO_OPENID");

  const extension = getFileExtension(filePath);
  const fileName = /^[a-z0-9_-]{1,128}$/i.test(String(uploadId || ""))
    ? uploadId
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const cloudPath = `${WARDROBE_DIR}/${nextOpenId}/${fileName}.${extension}`;

  const startedAt = Date.now();
  const result = await withTimeout(
    wx.cloud.uploadFile({ cloudPath, filePath }),
    "UPLOAD_WARDROBE_IMAGE",
    WARDROBE_UPLOAD_TIMEOUT_MS
  );
  const fileID = result && result.fileID;
  if (!fileID) throw new Error("UPLOAD_WARDROBE_IMAGE_NO_FILE_ID");
  logUpload("原图上传", "成功", uploadId || fileName, startedAt);

  return { fileID, cloudPath };
}

function getCachedProcessedImageUrl(fileID, rule = WARDROBE_PREVIEW_RULE) {
  const nextFileID = String(fileID || "").trim();
  if (!nextFileID) return "";
  if (nextFileID.indexOf("cloud://") !== 0) return nextFileID;
  const cacheEntry = tempUrlCache[nextFileID];
  if (cacheEntry && cacheEntry.url && cacheEntry.expireAt > Date.now()) {
    return appendProcessRule(cacheEntry.url, rule, nextFileID);
  }
  return nextFileID;
}

async function getProcessedImageUrls(fileIDs = [], rule = WARDROBE_PREVIEW_RULE) {
  const nextFileIDs = Array.from(new Set((fileIDs || []).filter(Boolean)));
  if (!nextFileIDs.length) return {};

  const now = Date.now();
  const resultMap = {};
  const missingFileIDs = [];

  nextFileIDs.forEach((fileID) => {
    const cacheEntry = tempUrlCache[fileID];
    if (cacheEntry && cacheEntry.url && cacheEntry.expireAt > now) {
      resultMap[fileID] = appendProcessRule(cacheEntry.url, rule, fileID);
      return;
    }
    if (String(fileID).indexOf("cloud://") !== 0) {
      resultMap[fileID] = fileID;
      return;
    }
    missingFileIDs.push(fileID);
  });

  if (!missingFileIDs.length) return resultMap;

  logInfo("wardrobeImage:tempUrl start", { count: missingFileIDs.length });
  const chunks = [];
  for (let index = 0; index < missingFileIDs.length; index += 50) {
    chunks.push(missingFileIDs.slice(index, index + 50));
  }

  const chunkResults = await Promise.all(
    chunks.map((chunk) =>
      withTimeout(getTempFileURL({ fileList: chunk }), "GET_WARDROBE_TEMP_URL").catch((error) => {
        logError("wardrobeImage:tempUrl failed", error, { count: chunk.length });
        return { fileList: [] };
      })
    )
  );

  chunkResults.forEach((response) => {
    ((response && response.fileList) || []).forEach((item) => {
      const fileID = item.fileID || "";
      const tempFileURL = item.tempFileURL || "";
      const fallbackUrl = tempFileURL || fileID;
      if (fileID) {
        tempUrlCache[fileID] = { url: fallbackUrl, expireAt: now + TEMP_URL_CACHE_TTL_MS };
        resultMap[fileID] = appendProcessRule(fallbackUrl, rule, fileID);
      }
    });
  });

  missingFileIDs.forEach((fileID) => {
    if (!resultMap[fileID]) resultMap[fileID] = fileID;
  });

  logInfo("wardrobeImage:tempUrl success", { count: missingFileIDs.length });
  return resultMap;
}

async function resolveWardrobeImageUrl(fileIDOrUrl) {
  const nextValue = String(fileIDOrUrl || "").trim();
  if (!nextValue) throw new Error("WARDROBE_RECOGNIZE_NO_IMAGE");
  if (nextValue.indexOf("cloud://") !== 0) return nextValue;

  const response = await withTimeout(getTempFileURL({ fileList: [nextValue] }), "GET_WARDROBE_RECOGNIZE_TEMP_URL");
  const fileInfo =
    (response.fileList || []).find((item) => item.fileID === nextValue) ||
    (response.fileList || [])[0];
  const tempFileURL = fileInfo && (fileInfo.tempFileURL || fileInfo.download_url || fileInfo.tempFileUrl);
  if (!tempFileURL) throw new Error("WARDROBE_RECOGNIZE_NO_TEMP_URL");
  return tempFileURL;
}

async function advanceWardrobeMattingStep(itemId, options = {}) {
  const nextItemId = String(itemId || "").trim();
  if (!nextItemId) return { ok: false, reason: "ADVANCE_MATTING_NO_ITEM_ID" };

  const startedAt = Date.now();
  const data = options.retry
    ? {
        action: "retry",
        itemId: nextItemId,
        version: String(options.version || ""),
        sourceImage: String(options.sourceImage || ""),
        updatedAt: String(options.updatedAt || ""),
        confirmRecreate: Boolean(options.confirmRecreate)
      }
    : {
        action: "advance",
        itemId: nextItemId,
        version: String(options.version || ""),
        stage: String(options.stage || "")
      };

  try {
    const result = await withTimeout(
      wx.cloud.callFunction({ name: WARDROBE_MATTING_WORKER_FUNCTION, data }),
      "ADVANCE_WARDROBE_MATTING",
      WARDROBE_MATTING_TIMEOUT_MS
    );
    const payload = (result && result.result) || {};
    if (payload.error) {
      logUpload("Worker调用", "失败", nextItemId, startedAt);
      return { ok: false, reason: String(payload.errorMessage || payload.error) };
    }
    return {
      ok: true,
      processed: Number(payload.processed || 0),
      results: Array.isArray(payload.results) ? payload.results : []
    };
  } catch (error) {
    logUpload("Worker调用", "失败（调用异常/超时）", nextItemId, startedAt);
    return { ok: false, reason: (error && (error.message || error.errMsg)) || "ADVANCE_MATTING_FAILED" };
  }
}

async function matchWardrobeOutfits(options = {}) {
  const clothes = Array.isArray(options.clothes) ? options.clothes.filter(Boolean) : [];
  if (!clothes.length) throw new Error("AI_MATCH_OUTFIT_NO_CLOTHES");

  logInfo("aiMatchOutfit:start", {
    functionName: AI_MATCH_OUTFIT_FUNCTION,
    timeoutMs: AI_MATCH_OUTFIT_TIMEOUT_MS,
    clothesCount: clothes.length
  });

  let result;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({
        name: AI_MATCH_OUTFIT_FUNCTION,
        data: {
          clothes,
          temp: options.temp,
          higher: options.higher,
          weight: options.weight,
          weather: options.weather,
          apparentTemperature: options.apparentTemperature,
          airQuality: options.airQuality,
          dressingIndex: options.dressingIndex,
          tempSensitivity: options.tempSensitivity,
          gender: options.gender,
          scene: options.scene,
          stylePref: options.stylePref
        }
      }),
      "AI_MATCH_OUTFIT",
      AI_MATCH_OUTFIT_TIMEOUT_MS
    );
  } catch (error) {
    logError("aiMatchOutfit:call failed", error, {
      functionName: AI_MATCH_OUTFIT_FUNCTION,
      clothesCount: clothes.length
    });
    throw error;
  }

  const payload = result.result || {};
  if (payload.error) {
    const payloadError = new Error(payload.errorMessage || payload.error || "AI_MATCH_OUTFIT_REMOTE_ERROR");
    logError("aiMatchOutfit:remote error", payloadError, { functionName: AI_MATCH_OUTFIT_FUNCTION, payload });
    throw payloadError;
  }

  if (!Array.isArray(payload.matches) || !payload.matches.length) {
    const payloadError = new Error(payload.errorMessage || "AI_MATCH_OUTFIT_INVALID_PAYLOAD");
    logError("aiMatchOutfit:invalid payload", payloadError, { functionName: AI_MATCH_OUTFIT_FUNCTION, payload });
    throw payloadError;
  }

  logInfo("aiMatchOutfit:success", { functionName: AI_MATCH_OUTFIT_FUNCTION, matchCount: payload.matches.length });
  return payload;
}

module.exports = {
  WARDROBE_PREVIEW_RULE,
  appendProcessRule,
  uploadAvatar,
  uploadWardrobeImage,
  getCachedProcessedImageUrl,
  getProcessedImageUrls,
  resolveWardrobeImageUrl,
  advanceWardrobeMattingStep,
  matchWardrobeOutfits
};
