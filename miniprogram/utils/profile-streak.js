// Pure Profile check-in badge level, top-worn leaderboard, and scene preference analytics.
"use strict";

const CHECKIN_TIERS = [
  { minCount: 30, id: "icon", title: "风格 ICON", nextAt: null },
  { minCount: 15, id: "curator", title: "衣橱主理人", nextAt: 30 },
  { minCount: 5, id: "stylist", title: "穿搭达人", nextAt: 15 },
  { minCount: 0, id: "starter", title: "初入衣橱", nextAt: 5 }
];

function resolveCheckinTier(totalRecords) {
  const count = Math.max(0, Math.floor(Number(totalRecords) || 0));
  const tier = CHECKIN_TIERS.find((t) => count >= t.minCount) || CHECKIN_TIERS[CHECKIN_TIERS.length - 1];
  return {
    id: tier.id,
    title: tier.title,
    totalRecords: count,
    remainingToNext: tier.nextAt ? Math.max(0, tier.nextAt - count) : 0
  };
}

function rankTopWornItems(wardrobeItems, limit = 3) {
  const max = Math.max(1, Number(limit) || 3);
  return (Array.isArray(wardrobeItems) ? wardrobeItems : [])
    .filter((item) => item && Number(item.wearCount || 0) > 0)
    .slice()
    .sort((a, b) => Number(b.wearCount || 0) - Number(a.wearCount || 0))
    .slice(0, max)
    .map((item) => ({
      id: String(item.id || "").trim(),
      title: String(item.title || item.name || "未命名单品").trim(),
      wearCount: Math.floor(Number(item.wearCount || 0)),
      category: String(item.category || "").trim()
    }));
}

function summarizeScenePreferences(outfitRecords) {
  const counts = {};
  (Array.isArray(outfitRecords) ? outfitRecords : []).forEach((rec) => {
    const scene = String((rec && rec.sceneId) || "").trim();
    if (!scene) return;
    counts[scene] = (counts[scene] || 0) + 1;
  });

  const entries = Object.keys(counts)
    .map((sceneId) => ({ sceneId, count: counts[sceneId] }))
    .sort((a, b) => b.count - a.count);

  return {
    favoriteScene: entries.length ? entries[0].sceneId : "",
    breakdown: entries
  };
}

module.exports = {
  CHECKIN_TIERS,
  resolveCheckinTier,
  rankTopWornItems,
  summarizeScenePreferences
};
