// Pure minimalist travel capsule wardrobe optimizer & luggage weight estimator.
"use strict";

const CATEGORY_WEIGHT_KG = {
  tops: 0.22,
  bottoms: 0.42,
  outerwear: 0.72,
  dresses: 0.36,
  shoes: 0.78,
  bags: 0.45,
  accessories: 0.1
};

function estimateLuggageWeightKg(items) {
  const total = (Array.isArray(items) ? items : []).reduce((sum, item) => {
    const cat = String((item && item.category) || "tops").trim();
    return sum + (CATEGORY_WEIGHT_KG[cat] || 0.3);
  }, 0);
  return Math.round(total * 100) / 100;
}

function isNeutralColor(item) {
  const colors = Array.isArray(item && item.colors) ? item.colors.join(" ") : String((item && item.colors) || "");
  return /白|黑|灰|米|卡其|藏青|燕麦|杏|棕/.test(colors);
}

function pickVersatile(pool, limit) {
  return (Array.isArray(pool) ? pool : [])
    .slice()
    .sort((a, b) => {
      const neutralDiff = (isNeutralColor(b) ? 1 : 0) - (isNeutralColor(a) ? 1 : 0);
      if (neutralDiff !== 0) return neutralDiff;
      return Number(b.wearCount || 0) - Number(a.wearCount || 0);
    })
    .slice(0, Math.max(0, limit));
}

function buildTravelCapsule(wardrobeItems, options = {}) {
  const days = Math.min(14, Math.max(1, Math.floor(Number(options.days) || 3)));
  const minTempC = Number.isFinite(Number(options.minTempC)) ? Number(options.minTempC) : 18;
  const available = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && item.id && !item.sold && !item.inLaundry
  );

  const topsTarget = Math.min(5, Math.max(2, Math.ceil(days * 0.6)));
  const bottomsTarget = Math.min(3, Math.max(1, Math.ceil(days / 3)));
  const outerwearTarget = minTempC <= 18 ? (minTempC <= 8 ? 2 : 1) : 0;
  const dressesTarget = days >= 3 && minTempC >= 16 ? 1 : 0;
  const shoesTarget = days >= 4 ? 2 : 1;

  const tops = pickVersatile(available.filter((i) => i.category === "tops"), topsTarget);
  const bottoms = pickVersatile(available.filter((i) => i.category === "bottoms"), bottomsTarget);
  const outerwear = pickVersatile(available.filter((i) => i.category === "outerwear"), outerwearTarget);
  const dresses = pickVersatile(available.filter((i) => i.category === "dresses"), dressesTarget);
  const shoes = pickVersatile(available.filter((i) => i.category === "shoes"), shoesTarget);

  const selected = [].concat(tops, bottoms, outerwear, dresses, shoes);
  const combinationCount = tops.length * Math.max(1, bottoms.length) + dresses.length;
  const estimatedWeightKg = estimateLuggageWeightKg(selected);
  const naiveItemCount = days * 2 + 1;
  const savingsPct = selected.length > 0 && naiveItemCount > selected.length
    ? Math.round(((naiveItemCount - selected.length) / naiveItemCount) * 100)
    : 0;

  return {
    days,
    minTempC,
    items: selected,
    itemCount: selected.length,
    combinationCount,
    estimatedWeightKg,
    savingsPct,
    breakdown: {
      tops: tops.length,
      bottoms: bottoms.length,
      outerwear: outerwear.length,
      dresses: dresses.length,
      shoes: shoes.length
    },
    summaryText: selected.length
      ? `${days} 天极简胶囊：带 ${selected.length} 件（约 ${estimatedWeightKg}kg），可混搭 ${combinationCount} 套造型`
      : "衣橱单品不足，暂无法生成旅行胶囊"
  };
}

module.exports = {
  CATEGORY_WEIGHT_KG,
  estimateLuggageWeightKg,
  buildTravelCapsule
};
