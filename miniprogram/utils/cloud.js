// Unified CloudBase client facade composing domain modules:
// - cloud-core.js (init, timeout, logging, pagination, error catalog)
// - cloud-weather.js (geolocation, weather, weather-outfit check)
// - cloud-travel.js (travel plans CRUD)
// - cloud-media.js (image uploads, temp URL cache, matting worker, AI outfit match)
// - cloud-community.js (outfit & transfer community feed)
"use strict";

const { defaultState, normalizeDefaultImageRef } = require("./data");
const { INVALID_USER_STATE_KEYS } = require("./cloud-state-filter");
const {
  normalizeAiRecommendationRecords,
  limitAiRecommendationRecords,
  sanitizeOutfitRecords
} = require("./cloud-record-limiter");
const core = require("./cloud-core");
const weatherDomain = require("./cloud-weather");
const travelDomain = require("./cloud-travel");
const mediaDomain = require("./cloud-media");
const communityDomain = require("./cloud-community");

const {
  init,
  getDb,
  logUpload,
  clone,
  maskText,
  serializeError,
  logInfo,
  logError,
  isMissingRecordError,
  ensureCloudUpdateApplied,
  withTimeout,
  getItemTimestamp,
  getCollectionDoc,
  fetchPagedCollectionDocs,
  formatCloudError
} = core;

const USER_STATE_COLLECTION = "user_states";
const WARDROBE_ITEM_COLLECTION = "wardrobe_items";
const AI_RECOMMENDATION_RECORD_COLLECTION = "ai_recommendation_records";
const OUTFIT_RECORD_COLLECTION = "outfit_records";
const USER_STATE_DOC_PREFIX = "user-state:";
const AI_RECOMMENDATION_RECORD_DOC_PREFIX = "ai-recommendation-records:";
const OUTFIT_RECORD_DOC_PREFIX = "outfit-records:";
const AUTH_LOGIN_FUNCTION = "authLogin";
const AUTH_LOGIN_TIMEOUT_MS = 12000;

function getUserStateDocId(openId) {
  return `${USER_STATE_DOC_PREFIX}${openId}`;
}

function getAiRecommendationRecordDocId(openId) {
  return `${AI_RECOMMENDATION_RECORD_DOC_PREFIX}${openId}`;
}

function getOutfitRecordDocId(openId) {
  return `${OUTFIT_RECORD_DOC_PREFIX}${openId}`;
}

const DEFAULT_WARDROBE_ITEM_IDS = (defaultState.wardrobeItems || []).reduce((result, item) => {
  if (item && item.id) {
    result[item.id] = true;
  }
  return result;
}, {});

function isDefaultWardrobeItem(item) {
  return !!(item && item.id && DEFAULT_WARDROBE_ITEM_IDS[item.id]);
}

function sanitizeWardrobeItems(items) {
  if (!Array.isArray(items)) return [];
  return clone(items).filter((item) => item && !isDefaultWardrobeItem(item));
}

function sanitizeAiRecommendationRecords(records) {
  return limitAiRecommendationRecords(normalizeAiRecommendationRecords(records));
}

function sanitizeUserStatePayload(state, options = {}) {
  const nextState = clone(state || defaultState);
  delete nextState.auth;
  INVALID_USER_STATE_KEYS.forEach((key) => {
    delete nextState[key];
  });
  if (options.removeWardrobeItems !== false) {
    delete nextState.wardrobeItems;
  }
  if (options.removeAiRecommendationRecords !== false) {
    delete nextState.aiRecommendationRecords;
  }
  if (options.removeOutfitRecords !== false) {
    delete nextState.outfitRecords;
  }
  return nextState;
}

function sanitizeCloudState(state) {
  return sanitizeUserStatePayload(state);
}

function hasInvalidUserStateFields(state) {
  const sourceState = state && typeof state === "object" ? state : {};
  return INVALID_USER_STATE_KEYS.some((key) => Object.prototype.hasOwnProperty.call(sourceState, key));
}

function isAuthLoginTimeoutError(error) {
  const message = String((error && (error.message || error.errMsg || error.errCode)) || "").toUpperCase();
  return message.indexOf("AUTH_LOGIN_TIMEOUT") >= 0;
}

async function getUserStateDoc(collection, openId) {
  return getCollectionDoc(collection, getUserStateDocId(openId), "GET_USER_STATE", {
    collectionName: USER_STATE_COLLECTION,
    openId,
    caller: "fetchUserState",
    throwOnError: true
  });
}

async function fetchWardrobeItemDocs(openId) {
  const db = getDb();
  if (!db || !openId) return [];
  const collection = db.collection(WARDROBE_ITEM_COLLECTION);
  const result = await fetchPagedCollectionDocs(collection, { userOpenId: openId }, "GET_WARDROBE_ITEMS");
  result.sort((left, right) => getItemTimestamp(right.updatedAt) - getItemTimestamp(left.updatedAt));
  return result;
}

function normalizeWardrobeItemDoc(record) {
  if (!record) return null;
  const nextRecord = clone(record);
  delete nextRecord._id;
  delete nextRecord._openid;
  delete nextRecord.userOpenId;
  nextRecord.image = normalizeDefaultImageRef(nextRecord.image);
  nextRecord.sourceImage = normalizeDefaultImageRef(nextRecord.sourceImage);
  nextRecord.processedImage = normalizeDefaultImageRef(nextRecord.processedImage);
  nextRecord.cutoutImage = normalizeDefaultImageRef(nextRecord.cutoutImage);
  nextRecord.displayImage = normalizeDefaultImageRef(nextRecord.displayImage);
  nextRecord._aiCloudUpdatedAt =
    record.updatedAt instanceof Date ? record.updatedAt.toISOString() : String(record.updatedAt || "");
  return nextRecord;
}

async function fetchWardrobeItems(openId) {
  const records = await fetchWardrobeItemDocs(openId);
  return records.map(normalizeWardrobeItemDoc).filter(Boolean);
}

function mergeWardrobeAiResult(item, remote) {
  if (!item || !remote || String(remote.sourceImage || "") !== String(item.sourceImage || "")) return item;
  const arc = "arcai-transparent-v1";
  if (
    (item.aiPipeline === arc && remote.aiPipeline !== arc) ||
    getItemTimestamp(remote._aiCloudUpdatedAt) < getItemTimestamp(item._aiCloudUpdatedAt)
  ) {
    return item;
  }

  const fields = [
    "_aiCloudUpdatedAt", "aiPipeline", "aiTaskVersion", "aiTaskClaim", "aiFailedStage", "aiTransparentVerified",
    "mattingStatus", "mattingError", "mattingErrorCode", "mattingRequestedAt", "mattingCompletedAt", "mattingStage",
    "mattingLockedAt", "mattingJobId", "mattingJobSubmittedAt", "precheckClothSubject", "processedImage",
    "aiSourceRevision", "aiGenerateMode", "aiGenerateAttemptId",
    "cutoutStatus", "cutoutError", "cutoutErrorCode", "cutoutRequestedAt", "cutoutCompletedAt", "cutoutImage", "image",
    "aiRecognitionStatus", "aiRecognitionError", "aiRecognitionErrorCode", "aiRecognitionRequestedAt", "aiRecognitionCompletedAt"
  ];
  const newRecognition =
    remote.aiRecognitionStatus === "done" &&
    (remote.aiPipeline !== arc ||
      (remote.aiTransparentVerified === true &&
        remote.mattingStage === "done" &&
        remote.cutoutStatus === "done" &&
        !!remote.cutoutImage &&
        remote.cutoutImage === remote.processedImage)) &&
    (item.aiRecognitionStatus !== "done" || item.aiRecognitionCompletedAt !== remote.aiRecognitionCompletedAt);
  if (newRecognition) {
    fields.push(
      "category", "kind", "title", "colors", "season", "styles", "temperature", "occasions", "material",
      "thickness", "version", "viewAngle", "description", "recognizedCategory", "subCategory"
    );
  }

  const patch = {};
  for (const field of fields) {
    if (remote[field] !== undefined && JSON.stringify(remote[field]) !== JSON.stringify(item[field])) {
      patch[field] = remote[field];
    }
  }
  return Object.keys(patch).length ? Object.assign({}, item, patch) : item;
}

async function fetchAiRecommendationRecords(openId, options = {}) {
  const db = getDb();
  const caller = String(options.caller || "").trim() || "unknown";
  if (!db || !openId) return [];

  const docId = getAiRecommendationRecordDocId(openId);
  const collection = db.collection(AI_RECOMMENDATION_RECORD_COLLECTION);
  const record = await getCollectionDoc(collection, docId, "GET_AI_RECOMMENDATION_RECORDS", {
    collectionName: AI_RECOMMENDATION_RECORD_COLLECTION,
    openId,
    caller,
    throwOnError: true
  });
  const rawRecords = normalizeAiRecommendationRecords(record && record.records);
  const records = limitAiRecommendationRecords(rawRecords);

  if (rawRecords.length > records.length) {
    logInfo("aiRecommendationRecords:trim stale records", {
      openId: maskText(openId),
      before: rawRecords.length,
      after: records.length
    });
    saveAiRecommendationRecords(records, openId).catch((error) => {
      logError("aiRecommendationRecords:background trim failed", error, {
        openId: maskText(openId),
        before: rawRecords.length,
        after: records.length
      });
    });
  }

  return records;
}

async function fetchOutfitRecords(openId, options = {}) {
  const db = getDb();
  const caller = String(options.caller || "").trim() || "unknown";
  if (!db || !openId) return [];

  const docId = getOutfitRecordDocId(openId);
  const collection = db.collection(OUTFIT_RECORD_COLLECTION);
  const record = await getCollectionDoc(collection, docId, "GET_OUTFIT_RECORDS", {
    collectionName: OUTFIT_RECORD_COLLECTION,
    openId,
    caller,
    throwOnError: true
  });
  return sanitizeOutfitRecords(record && record.records);
}

function hasLegacyAiRecommendationRecords(state) {
  return !!(state && Object.prototype.hasOwnProperty.call(state, "aiRecommendationRecords"));
}

function extractLegacyAiRecommendationRecords(state) {
  return sanitizeAiRecommendationRecords(state && state.aiRecommendationRecords);
}

function hasLegacyOutfitRecords(state) {
  return !!(state && Object.prototype.hasOwnProperty.call(state, "outfitRecords"));
}

function extractLegacyOutfitRecords(state) {
  return sanitizeOutfitRecords(state && state.outfitRecords);
}

function hasLegacySplitCollections(state) {
  return hasLegacyAiRecommendationRecords(state) || hasLegacyOutfitRecords(state);
}

async function cleanupLegacySplitCollections(collection, openId, state) {
  const db = getDb();
  try {
    await withTimeout(
      collection.doc(getUserStateDocId(openId)).update({
        data: {
          state: sanitizeUserStatePayload(state, { removeWardrobeItems: false }),
          updatedAt: db.serverDate()
        }
      }),
      "CLEANUP_LEGACY_SPLIT_COLLECTIONS"
    );
  } catch (error) {
    logError("userState:cleanup legacy split collections failed", error, { openId: maskText(openId) });
  }
}

async function migrateLegacyUserState(collection, openId) {
  const db = getDb();
  const response = await withTimeout(
    collection.where({ _openid: openId }).limit(1).get(),
    "GET_LEGACY_USER_STATE"
  );
  if (!response.data.length) return null;

  const legacyRecord = response.data[0];
  const nextState = legacyRecord.state || defaultState;
  await withTimeout(
    collection.doc(getUserStateDocId(openId)).set({
      data: {
        state: sanitizeUserStatePayload(nextState, {
          removeWardrobeItems: false,
          removeAiRecommendationRecords: false,
          removeOutfitRecords: false
        }),
        createdAt: legacyRecord.createdAt || db.serverDate(),
        updatedAt: db.serverDate()
      }
    }),
    "MIGRATE_USER_STATE"
  );
  return nextState;
}

async function login() {
  logInfo("authLogin:start", { functionName: AUTH_LOGIN_FUNCTION, timeoutMs: AUTH_LOGIN_TIMEOUT_MS });
  let result;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({ name: AUTH_LOGIN_FUNCTION }),
      "AUTH_LOGIN",
      AUTH_LOGIN_TIMEOUT_MS
    );
  } catch (error) {
    if (!isAuthLoginTimeoutError(error)) {
      logError("authLogin:call failed", error, { functionName: AUTH_LOGIN_FUNCTION });
      throw error;
    }
    logError("authLogin:call timeout, retrying", error, { functionName: AUTH_LOGIN_FUNCTION });
    try {
      result = await withTimeout(
        wx.cloud.callFunction({ name: AUTH_LOGIN_FUNCTION }),
        "AUTH_LOGIN_RETRY",
        AUTH_LOGIN_TIMEOUT_MS
      );
    } catch (retryError) {
      logError("authLogin:retry failed", retryError, { functionName: AUTH_LOGIN_FUNCTION });
      throw retryError;
    }
  }

  const payload = result.result || {};
  if (!payload.openId) {
    const payloadError = new Error(payload.errorMessage || "AUTH_LOGIN_NO_OPENID");
    logError("authLogin:invalid payload", payloadError, { functionName: AUTH_LOGIN_FUNCTION, payload });
    throw payloadError;
  }

  logInfo("authLogin:success", {
    functionName: AUTH_LOGIN_FUNCTION,
    openId: maskText(payload.openId),
    unionIdPresent: !!payload.unionId,
    appId: payload.appId || ""
  });
  return payload;
}

async function fetchUserState(openId) {
  const db = getDb();
  if (!db || !openId) {
    logInfo("userState:skip fetch", { databaseReady: !!db, openId: maskText(openId) });
    return null;
  }

  logInfo("userState:fetch start", { openId: maskText(openId) });
  const collection = db.collection(USER_STATE_COLLECTION);
  const [currentRecord, fetchedWardrobeItems, fetchedAiRecords, fetchedOutfitRecords] = await Promise.all([
    getUserStateDoc(collection, openId),
    fetchWardrobeItems(openId).catch((error) => {
      logError("wardrobeItems:fetch failed", error, { openId: maskText(openId) });
      throw error;
    }),
    fetchAiRecommendationRecords(openId, { caller: "fetchUserState" }).catch((error) => {
      logError("aiRecommendationRecords:fetch failed", error, { openId: maskText(openId) });
      throw error;
    }),
    fetchOutfitRecords(openId, { caller: "fetchUserState" }).catch((error) => {
      logError("outfitRecords:fetch failed", error, { openId: maskText(openId) });
      throw error;
    })
  ]);
  let statePayload = currentRecord ? currentRecord.state || {} : null;

  if (!statePayload) {
    try {
      const migratedState = await migrateLegacyUserState(collection, openId);
      if (migratedState) {
        statePayload = migratedState;
        logInfo("userState:migrated legacy", { openId: maskText(openId) });
      }
    } catch (error) {
      logError("userState:migrate legacy failed", error, { openId: maskText(openId) });
      throw error;
    }
  }

  if (!statePayload) {
    try {
      await withTimeout(
        collection.doc(getUserStateDocId(openId)).set({
          data: {
            state: sanitizeCloudState(defaultState),
            createdAt: db.serverDate(),
            updatedAt: db.serverDate()
          }
        }),
        "INIT_USER_STATE"
      );
      logInfo("userState:initialized", { openId: maskText(openId) });
    } catch (error) {
      logError("userState:init failed", error, { openId: maskText(openId) });
      throw error;
    }
    return null;
  }

  if (hasInvalidUserStateFields(statePayload)) {
    const sanitizedStatePayload = sanitizeUserStatePayload(statePayload, {
      removeWardrobeItems: false,
      removeAiRecommendationRecords: false,
      removeOutfitRecords: false
    });
    statePayload = sanitizedStatePayload;
    withTimeout(
      collection.doc(getUserStateDocId(openId)).update({
        data: { state: sanitizedStatePayload, updatedAt: db.serverDate() }
      }),
      "CLEANUP_USER_STATE"
    ).catch((error) => {
      console.warn("[cloud]", logError("userState:cleanup invalid fields failed", error, { openId: maskText(openId) }));
    });
  }

  const wardrobeItems = fetchedWardrobeItems || [];
  let aiRecommendationRecords = fetchedAiRecords || [];
  let outfitRecords = fetchedOutfitRecords || [];

  const legacyAiRecommendationRecords = extractLegacyAiRecommendationRecords(statePayload);
  const legacyOutfitRecords = extractLegacyOutfitRecords(statePayload);

  if (!aiRecommendationRecords.length && legacyAiRecommendationRecords.length) {
    const limitedLegacy = sanitizeAiRecommendationRecords(legacyAiRecommendationRecords);
    await saveAiRecommendationRecords(limitedLegacy, openId);
    aiRecommendationRecords = limitedLegacy;
  }
  if (!outfitRecords.length && legacyOutfitRecords.length) {
    await saveOutfitRecords(legacyOutfitRecords, openId);
    outfitRecords = legacyOutfitRecords;
  }
  if (hasLegacySplitCollections(statePayload)) {
    cleanupLegacySplitCollections(collection, openId, statePayload);
  }

  logInfo("userState:fetch hit", {
    openId: maskText(openId),
    wardrobeCount: wardrobeItems.length,
    aiRecommendationRecordCount: aiRecommendationRecords.length,
    outfitRecordCount: outfitRecords.length
  });

  return Object.assign({}, sanitizeCloudState(statePayload), {
    wardrobeItems,
    aiRecommendationRecords,
    outfitRecords
  });
}

async function saveUserState(state, openId) {
  const db = getDb();
  if (!db || !openId) {
    logInfo("userState:skip save", { databaseReady: !!db, openId: maskText(openId) });
    return;
  }

  logInfo("userState:save start", { openId: maskText(openId) });
  const collection = db.collection(USER_STATE_COLLECTION);
  const docId = getUserStateDocId(openId);

  try {
    const updateResult = await withTimeout(
      collection.doc(docId).update({
        data: { state: sanitizeCloudState(state), updatedAt: db.serverDate() }
      }),
      "UPDATE_USER_STATE"
    );
    const updatedCount = ensureCloudUpdateApplied(updateResult, "UPDATE_USER_STATE_NO_DOCUMENT");
    logInfo("userState:update success", { openId: maskText(openId), updatedCount });
    return;
  } catch (error) {
    logError("userState:update failed, fallback set", error, {
      openId: maskText(openId),
      updatedCount: Number(error && error.updatedCount) || 0
    });
    await withTimeout(
      collection.doc(docId).set({
        data: { state: sanitizeCloudState(state), createdAt: db.serverDate(), updatedAt: db.serverDate() }
      }),
      "UPSERT_USER_STATE"
    );
    logInfo("userState:upsert success", { openId: maskText(openId) });
  }
}

async function saveRecordCollection(options = {}) {
  const db = getDb();
  const {
    collectionName,
    docId,
    openId,
    records,
    sanitizeRecords,
    logPrefix,
    updateTimeoutLabel,
    upsertTimeoutLabel
  } = options;

  if (!db || !openId) {
    logInfo(`${logPrefix}:skip save`, { databaseReady: !!db, openId: maskText(openId) });
    return;
  }

  const collection = db.collection(collectionName);
  const nextRecords = sanitizeRecords(records);
  logInfo(`${logPrefix}:save start`, { openId: maskText(openId), count: nextRecords.length });

  try {
    const updateResult = await withTimeout(
      collection.doc(docId).update({
        data: { userOpenId: openId, records: nextRecords, updatedAt: db.serverDate() }
      }),
      updateTimeoutLabel
    );
    const updatedCount = ensureCloudUpdateApplied(updateResult, `${updateTimeoutLabel}_NO_DOCUMENT`);
    logInfo(`${logPrefix}:update success`, { openId: maskText(openId), count: nextRecords.length, updatedCount });
    return;
  } catch (error) {
    console.warn(`[cloud] ${logPrefix}:update failed, fallback set`, {
      collectionName,
      docId,
      openId: maskText(openId),
      count: nextRecords.length,
      error: serializeError(error)
    });
  }

  await withTimeout(
    collection.doc(docId).set({
      data: { userOpenId: openId, records: nextRecords, createdAt: db.serverDate(), updatedAt: db.serverDate() }
    }),
    upsertTimeoutLabel
  );
  logInfo(`${logPrefix}:upsert success`, { openId: maskText(openId), count: nextRecords.length });
}

async function saveAiRecommendationRecords(records, openId) {
  return saveRecordCollection({
    collectionName: AI_RECOMMENDATION_RECORD_COLLECTION,
    docId: getAiRecommendationRecordDocId(openId),
    openId,
    records,
    sanitizeRecords: sanitizeAiRecommendationRecords,
    logPrefix: "aiRecommendationRecords",
    updateTimeoutLabel: "UPDATE_AI_RECOMMENDATION_RECORDS",
    upsertTimeoutLabel: "UPSERT_AI_RECOMMENDATION_RECORDS"
  });
}

async function saveOutfitRecords(records, openId) {
  return saveRecordCollection({
    collectionName: OUTFIT_RECORD_COLLECTION,
    docId: getOutfitRecordDocId(openId),
    openId,
    records,
    sanitizeRecords: sanitizeOutfitRecords,
    logPrefix: "outfitRecords",
    updateTimeoutLabel: "UPDATE_OUTFIT_RECORDS",
    upsertTimeoutLabel: "UPSERT_OUTFIT_RECORDS"
  });
}

async function syncWardrobeItemsDelta(delta, openId) {
  const db = getDb();
  if (!db || !openId) {
    logInfo("wardrobeItems:skip delta sync", { databaseReady: !!db, openId: maskText(openId) });
    return;
  }

  const payload = delta && typeof delta === "object" ? delta : {};
  const creates = sanitizeWardrobeItems(payload.creates);
  const updates = Array.isArray(payload.updates) ? payload.updates : [];
  const removedIds = Array.from(
    new Set((Array.isArray(payload.removedIds) ? payload.removedIds : []).map((id) => String(id || "").trim()).filter(Boolean))
  );

  if (!creates.length && !updates.length && !removedIds.length) return;

  const collection = db.collection(WARDROBE_ITEM_COLLECTION);
  const counts = {
    openId: maskText(openId),
    createdCount: creates.length,
    updatedCount: updates.length,
    removedCount: removedIds.length
  };
  logInfo("wardrobeItems:delta sync start", counts);

  function writableFields(item) {
    const data = clone(item);
    delete data._id;
    delete data._openid;
    delete data.userOpenId;
    delete data.id;
    delete data._aiCloudUpdatedAt;
    return data;
  }

  const createTasks = creates.map(async (item) => {
    try {
      return await withTimeout(
        collection.add({
          data: Object.assign(writableFields(item), { _id: String(item.id), id: String(item.id), userOpenId: openId })
        }),
        "CREATE_WARDROBE_ITEM"
      );
    } catch (error) {
      if (item.aiPipeline === "arcai-transparent-v1") {
        const existing = await withTimeout(collection.doc(String(item.id)).get(), "READ_WARDROBE_ITEM").catch(() => null);
        const data = existing && existing.data;
        if (data && String(data._openid || data.userOpenId || "") === openId && data.sourceImage === item.sourceImage) return;
      }
      throw error;
    }
  });

  const updateTasks = updates.map(async ({ id, fields }) => {
    const data = writableFields(fields);
    if (!Object.keys(data).length) return;
    if (data.precheckClothSubject === null) {
      data.precheckClothSubject = db.command.set(null);
    }
    const result = await withTimeout(collection.doc(String(id)).update({ data }), "UPDATE_WARDROBE_ITEM");
    ensureCloudUpdateApplied(result, "UPDATE_WARDROBE_ITEM_NO_DOCUMENT");
  });

  const removeTasks = removedIds.map((itemId) =>
    withTimeout(collection.doc(itemId).remove(), "REMOVE_WARDROBE_ITEM").catch((error) => {
      if (isMissingRecordError(error)) return null;
      throw error;
    })
  );

  await Promise.all(createTasks.concat(updateTasks, removeTasks));
  logInfo("wardrobeItems:delta sync success", counts);
}

async function syncTransferPostsForWardrobeDelta(delta, options = {}) {
  return communityDomain.syncTransferPostsForWardrobeDelta(delta, options, sanitizeWardrobeItems);
}

module.exports = {
  init,
  formatCloudError,
  login,
  fetchWeatherForecast: weatherDomain.fetchWeatherForecast,
  fetchAutoCurrentWeather: weatherDomain.fetchAutoCurrentWeather,
  fetchAutoWeatherForecast: weatherDomain.fetchAutoWeatherForecast,
  resolveAutoWeatherContext: weatherDomain.resolveAutoWeatherContext,
  fetchUserState,
  saveUserState,
  fetchWardrobeItems,
  mergeWardrobeAiResult,
  fetchAiRecommendationRecords,
  saveAiRecommendationRecords,
  fetchOutfitRecords,
  saveOutfitRecords,
  syncWardrobeItemsDelta,
  fetchTravelPlans: travelDomain.fetchTravelPlans,
  createTravelPlan: travelDomain.createTravelPlan,
  updateTravelPlan: travelDomain.updateTravelPlan,
  deleteTravelPlan: travelDomain.deleteTravelPlan,
  uploadAvatar: mediaDomain.uploadAvatar,
  logUpload,
  uploadWardrobeImage: mediaDomain.uploadWardrobeImage,
  getCachedProcessedImageUrl: mediaDomain.getCachedProcessedImageUrl,
  getProcessedImageUrls: mediaDomain.getProcessedImageUrls,
  resolveWardrobeImageUrl: mediaDomain.resolveWardrobeImageUrl,
  advanceWardrobeMattingStep: mediaDomain.advanceWardrobeMattingStep,
  matchWardrobeOutfits: mediaDomain.matchWardrobeOutfits,
  checkWeatherRecommendation: weatherDomain.checkWeatherRecommendation,
  publishOutfitPost: communityDomain.publishOutfitPost,
  syncTransferPostsForWardrobeDelta,
  fetchTransferPosts: communityDomain.fetchTransferPosts,
  fetchTransferPostDetail: communityDomain.fetchTransferPostDetail,
  toggleTransferFavorite: communityDomain.toggleTransferFavorite,
  incrementTransferPostView: communityDomain.incrementTransferPostView,
  followOutfitToWardrobe: communityDomain.followOutfitToWardrobe,
  deleteTransferPost: communityDomain.deleteTransferPost,
  reportTransferPost: communityDomain.reportTransferPost,
  fetchFollowedOutfits: communityDomain.fetchFollowedOutfits
};
