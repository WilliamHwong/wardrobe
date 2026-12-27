// Community outfit sharing & transfer feed CloudBase client domain.
"use strict";

const { serializeError, logInfo, logError, withTimeout } = require("./cloud-core");

const TRANSFER_FUNCTION = "transfer";
const TRANSFER_TIMEOUT_MS = 15000;

async function callTransferAction(action, data = {}, timeoutMs = TRANSFER_TIMEOUT_MS) {
  const nextAction = String(action || "").trim();
  if (!nextAction) throw new Error("TRANSFER_ACTION_REQUIRED");

  logInfo("transfer:call start", { functionName: TRANSFER_FUNCTION, action: nextAction, timeoutMs });

  let result;
  try {
    result = await withTimeout(
      wx.cloud.callFunction({
        name: TRANSFER_FUNCTION,
        data: Object.assign({}, data || {}, { action: nextAction })
      }),
      `TRANSFER_${nextAction}`,
      timeoutMs
    );
  } catch (error) {
    logError("transfer:call failed", error, { functionName: TRANSFER_FUNCTION, action: nextAction });
    throw error;
  }

  const payload = result.result || {};
  if (payload.error) {
    const payloadError = new Error(payload.errorMessage || payload.error || "TRANSFER_REMOTE_ERROR");
    logError("transfer:remote error", payloadError, { functionName: TRANSFER_FUNCTION, action: nextAction, payload });
    throw payloadError;
  }

  return payload;
}

async function publishTransferPost(wardrobeItem, options = {}) {
  const item = wardrobeItem && typeof wardrobeItem === "object" ? wardrobeItem : {};
  const wardrobeItemId = String(item.id || item._id || options.wardrobeItemId || "").trim();

  return callTransferAction("publishTransferPost", {
    wardrobeItemId,
    outfitItemIds: Array.isArray(options.outfitItemIds) ? options.outfitItemIds : (wardrobeItemId ? [wardrobeItemId] : []),
    wardrobeItem: item,
    userProfile: options.userProfile || {},
    ownerNickname: options.ownerNickname || "",
    ownerAvatar: options.ownerAvatar || "",
    categoryLabel: options.categoryLabel || "",
    sceneLabel: options.sceneLabel || "",
    title: options.title || "",
    caption: options.caption || "",
    image: options.image || ""
  });
}

async function publishOutfitPost(options = {}) {
  return callTransferAction("publishTransferPost", {
    outfitItemIds: Array.isArray(options.outfitItemIds) ? options.outfitItemIds : [],
    outfitItems: Array.isArray(options.outfitItems) ? options.outfitItems : [],
    userProfile: options.userProfile || {},
    ownerNickname: options.ownerNickname || "",
    ownerAvatar: options.ownerAvatar || "",
    categoryLabel: options.categoryLabel || "",
    sceneLabel: options.sceneLabel || "",
    title: options.title || "",
    caption: options.caption || "",
    image: options.image || "",
    category: options.category || ""
  });
}

async function syncTransferPostsForWardrobeDelta(delta, options = {}, sanitizeWardrobeItems) {
  const payload = delta && typeof delta === "object" ? delta : {};
  const transferUpserts = Array.isArray(payload.transferUpserts) ? payload.transferUpserts : payload.upserts;
  const items = typeof sanitizeWardrobeItems === "function" ? sanitizeWardrobeItems(transferUpserts) : (Array.isArray(transferUpserts) ? transferUpserts : []);
  const upserts = items.filter(
    (item) =>
      item &&
      (item.isForTransfer ||
        item.transferPostId ||
        String(item.transferStatus || "").trim() === "offline" ||
        String(item.transferStatus || "").trim() === "sold")
  );

  if (!upserts.length) return [];

  const results = [];
  for (let index = 0; index < upserts.length; index += 1) {
    const item = upserts[index];
    try {
      const result = await publishTransferPost(item, { userProfile: options.userProfile || {} });
      results.push({ itemId: item.id, ok: true, result });
    } catch (error) {
      console.warn("[cloud] transfer:publish from wardrobe delta failed", {
        itemId: item && item.id,
        error: serializeError(error)
      });
      results.push({ itemId: item && item.id, ok: false, error: serializeError(error) });
    }
  }

  return results;
}

async function fetchTransferPosts(options = {}) {
  return callTransferAction("fetchTransferPosts", {
    tab: options.tab || "",
    category: options.category || options.filter || "",
    sort: options.sort || "",
    limit: options.limit || 40
  });
}

async function fetchTransferPostDetail(postId) {
  return callTransferAction("fetchTransferPostDetail", { postId });
}

async function toggleTransferFavorite(postId) {
  return callTransferAction("toggleTransferFavorite", { postId });
}

async function incrementTransferPostView(postId) {
  return callTransferAction("incrementTransferPostView", { postId });
}

async function followOutfitToWardrobe(postId) {
  return callTransferAction("followOutfitToWardrobe", { postId });
}

async function deleteTransferPost(postId) {
  return callTransferAction("deleteTransferPost", { postId });
}

async function reportTransferPost(postId, reason = "") {
  return callTransferAction("reportTransferPost", { postId, reason });
}

async function fetchFollowedOutfits(options = {}) {
  return callTransferAction("fetchFollowedOutfits", { limit: options.limit || 40 });
}

module.exports = {
  callTransferAction,
  publishTransferPost,
  publishOutfitPost,
  syncTransferPostsForWardrobeDelta,
  fetchTransferPosts,
  fetchTransferPostDetail,
  toggleTransferFavorite,
  incrementTransferPostView,
  followOutfitToWardrobe,
  deleteTransferPost,
  reportTransferPost,
  fetchFollowedOutfits
};
