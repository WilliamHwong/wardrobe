// Pure multi-wardrobe / family space manager (foundation for personal + family closets).
"use strict";

const DEFAULT_SPACE_ID = "default";
const MAX_SPACES = 5;

function createDefaultSpace() {
  return { id: DEFAULT_SPACE_ID, name: "我的衣橱", isDefault: true };
}

function normalizeSpaces(rawSpaces) {
  const list = Array.isArray(rawSpaces) ? rawSpaces.filter((s) => s && s.id && s.name) : [];
  if (!list.some((s) => s.id === DEFAULT_SPACE_ID)) {
    list.unshift(createDefaultSpace());
  }
  const seen = new Set();
  return list
    .filter((s) => {
      const id = String(s.id).trim();
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    })
    .slice(0, MAX_SPACES)
    .map((s) => ({
      id: String(s.id).trim(),
      name: String(s.name).trim().slice(0, 12),
      isDefault: String(s.id).trim() === DEFAULT_SPACE_ID
    }));
}

function addWardrobeSpace(rawSpaces, name, customId) {
  const cleanName = String(name || "").trim().slice(0, 12);
  if (!cleanName) {
    return { ok: false, error: "SPACE_NAME_REQUIRED", spaces: normalizeSpaces(rawSpaces) };
  }
  const spaces = normalizeSpaces(rawSpaces);
  if (spaces.length >= MAX_SPACES) {
    return { ok: false, error: "SPACE_LIMIT_REACHED", spaces };
  }
  if (spaces.some((s) => s.name === cleanName)) {
    return { ok: false, error: "SPACE_NAME_DUPLICATE", spaces };
  }
  const nextId = String(customId || `space-${Date.now()}`).trim();
  const created = { id: nextId, name: cleanName, isDefault: false };
  return { ok: true, error: "", space: created, spaces: spaces.concat(created) };
}

function filterItemsBySpace(items, activeSpaceId) {
  const target = String(activeSpaceId || DEFAULT_SPACE_ID).trim() || DEFAULT_SPACE_ID;
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || typeof item !== "object") return false;
    const itemSpace = String(item.wardrobeSpaceId || DEFAULT_SPACE_ID).trim() || DEFAULT_SPACE_ID;
    return itemSpace === target;
  });
}

function assignItemsToSpace(items, itemIds, targetSpaceId) {
  const target = String(targetSpaceId || DEFAULT_SPACE_ID).trim() || DEFAULT_SPACE_ID;
  const idSet = new Set((Array.isArray(itemIds) ? itemIds : []).map((id) => String(id || "").trim()).filter(Boolean));
  return (Array.isArray(items) ? items : []).map((item) => {
    if (!item || !idSet.has(String(item.id || "").trim())) return item;
    return Object.assign({}, item, { wardrobeSpaceId: target });
  });
}

module.exports = {
  DEFAULT_SPACE_ID,
  MAX_SPACES,
  createDefaultSpace,
  normalizeSpaces,
  addWardrobeSpace,
  filterItemsBySpace,
  assignItemsToSpace
};
