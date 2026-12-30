// Pure pre-purchase rational shopping advisor: detects duplicates, estimates outfit pairings & breakeven wears.
"use strict";

const { parseYuan } = require("./wardrobe-budget");

const COMPLEMENT_CATEGORY_MAP = {
  tops: ["bottoms", "outerwear"],
  bottoms: ["tops", "outerwear"],
  outerwear: ["tops", "bottoms", "dresses"],
  dresses: ["outerwear", "shoes", "bags"],
  shoes: ["tops", "bottoms", "dresses"],
  bags: ["tops", "dresses", "outerwear"],
  accessories: ["tops", "dresses", "outerwear"]
};

function normalizeColors(item) {
  const raw = item && item.colors;
  if (Array.isArray(raw)) return raw.map((c) => String(c || "").trim()).filter(Boolean);
  return String(raw || "")
    .split(/[、,，/\s]+/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function isNeutralColorName(color) {
  return /白|黑|灰|米|卡其|藏青|燕麦|杏|棕/.test(String(color || ""));
}

function evaluatePurchaseCandidate(candidate, wardrobeItems, options = {}) {
  const cand = candidate && typeof candidate === "object" ? candidate : {};
  const list = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && typeof item === "object" && !item.sold
  );
  const category = String(cand.category || "tops").trim();
  const candColors = normalizeColors(cand);
  const price = parseYuan(cand.purchasePrice || cand.price);
  const targetCpw = Math.max(5, Number(options.targetCpw) || 20);

  const similarItems = list.filter((item) => {
    if (String(item.category || "") !== category) return false;
    const itemColors = normalizeColors(item);
    if (!candColors.length || !itemColors.length) return false;
    return candColors.some((c) => itemColors.includes(c));
  });

  const complementCats = COMPLEMENT_CATEGORY_MAP[category] || ["tops", "bottoms"];
  const compatibleItems = list.filter((item) => {
    if (!complementCats.includes(String(item.category || ""))) return false;
    const itemColors = normalizeColors(item);
    if (!candColors.length || !itemColors.length) return true;
    const candNeutral = candColors.some(isNeutralColorName);
    const itemNeutral = itemColors.some(isNeutralColorName);
    return candNeutral || itemNeutral || candColors.some((c) => itemColors.includes(c));
  });

  const breakevenWears = price > 0 ? Math.max(1, Math.ceil(price / targetCpw)) : 0;

  let score = 70;
  if (similarItems.length === 0) score += 15;
  else score -= Math.min(45, similarItems.length * 18);

  score += Math.min(15, compatibleItems.length * 3);
  if (breakevenWears > 30) score -= 12;
  else if (breakevenWears > 0 && breakevenWears <= 10) score += 5;

  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict = "可以入手";
  if (score >= 82) verdict = "强烈建议入手";
  else if (score >= 62) verdict = "可以入手";
  else if (score >= 42) verdict = "建议冷静 24 小时";
  else verdict = "高度重复，暂不建议";

  const reasons = [];
  if (similarItems.length > 0) {
    reasons.push(`衣橱已有 ${similarItems.length} 件同品类同色系单品`);
  } else {
    reasons.push("衣橱暂无同色系重复，能补齐搭配空白");
  }
  reasons.push(`可与现有 ${compatibleItems.length} 件单品形成百搭组合`);
  if (breakevenWears > 0) {
    reasons.push(`按 ¥${targetCpw}/次计算需穿满 ${breakevenWears} 次回本`);
  }

  return {
    score,
    verdict,
    similarCount: similarItems.length,
    compatibleCount: compatibleItems.length,
    breakevenWears,
    reasons,
    summaryText: `${verdict}（${score}分）· ${reasons[0]}`
  };
}

module.exports = {
  evaluatePurchaseCandidate
};
