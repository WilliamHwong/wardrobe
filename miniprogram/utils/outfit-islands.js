// Pure wardrobe "outfit island" detector: finds hard-to-pair garments and suggests rescue pairings.
"use strict";

const COMPLEMENT_MAP = {
  tops: ["bottoms", "outerwear"],
  bottoms: ["tops", "outerwear"],
  outerwear: ["tops", "bottoms", "dresses"],
  dresses: ["outerwear", "shoes", "bags"],
  shoes: ["tops", "bottoms", "dresses"],
  bags: ["tops", "dresses", "outerwear"]
};

function getColors(item) {
  const raw = item && item.colors;
  if (Array.isArray(raw)) return raw.map((c) => String(c || "").trim()).filter(Boolean);
  return String(raw || "")
    .split(/[、,，/\s]+/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function isNeutral(color) {
  return /白|黑|灰|米|卡其|藏青|燕麦|杏|棕/.test(String(color || ""));
}

function canPair(itemA, itemB) {
  if (!itemA || !itemB || itemA.id === itemB.id) return false;
  const complements = COMPLEMENT_MAP[itemA.category] || [];
  if (!complements.includes(itemB.category)) return false;
  const colorsA = getColors(itemA);
  const colorsB = getColors(itemB);
  if (!colorsA.length || !colorsB.length) return true;
  if (colorsA.some(isNeutral) || colorsB.some(isNeutral)) return true;
  return colorsA.some((c) => colorsB.includes(c));
}

function computePairabilityMap(wardrobeItems) {
  const active = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && item.id && !item.sold
  );
  const result = Object.create(null);
  active.forEach((item) => {
    let count = 0;
    active.forEach((other) => {
      if (canPair(item, other)) count += 1;
    });
    result[item.id] = count;
  });
  return result;
}

function buildRescueTip(item, pairCount) {
  const cat = String((item && item.category) || "tops");
  if (pairCount === 0) {
    if (cat === "tops") return "建议搭配白色/藏青/牛仔基础色下装，立刻激活百搭度";
    if (cat === "bottoms") return "建议配纯白或米色极简上衣压住视觉重心";
    if (cat === "outerwear") return "建议内搭黑白灰顺色打底，降低配色冲突";
    return "建议与衣橱里的黑白米基础单品做单重点呼应";
  }
  return `当前仅能搭配 ${pairCount} 件单品，可尝试同色系叠穿提升出场率`;
}

function findWardrobeIslands(wardrobeItems, options = {}) {
  const maxPairs = Math.max(0, Number(options.maxPairCount !== undefined ? options.maxPairCount : 1));
  const limit = Math.max(1, Number(options.limit) || 3);
  const active = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && item.id && !item.sold
  );
  const pairMap = computePairabilityMap(active);

  const islands = active
    .map((item) => ({
      id: String(item.id),
      title: String(item.title || item.name || "未命名单品").trim(),
      category: String(item.category || "").trim(),
      wearCount: Math.max(0, Math.floor(Number(item.wearCount || 0))),
      pairCount: pairMap[item.id] || 0
    }))
    .filter((entry) => entry.pairCount <= maxPairs)
    .sort((a, b) => (a.pairCount !== b.pairCount ? a.pairCount - b.pairCount : a.wearCount - b.wearCount));

  const topIslands = islands.slice(0, limit).map((entry) =>
    Object.assign({}, entry, { rescueTip: buildRescueTip(entry, entry.pairCount) })
  );

  return {
    totalChecked: active.length,
    islandCount: islands.length,
    islands: topIslands,
    summaryText: islands.length
      ? `发现 ${islands.length} 件难搭「孤岛单品」，可优先用基础中性色拯救`
      : "衣橱单品互联度极高，暂无难搭孤岛单品"
  };
}

module.exports = {
  computePairabilityMap,
  findWardrobeIslands
};
