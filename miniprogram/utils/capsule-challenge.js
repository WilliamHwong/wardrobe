// Pure 10x10 / 7x7 / 333 minimalist capsule wardrobe challenge tracker.
"use strict";

const CHALLENGE_TEMPLATES = {
  "10x10": { id: "10x10", title: "10×10 极简挑战", itemTarget: 10, dayTarget: 10, desc: "10 件核心单品穿满 10 天不重样" },
  "7x7": { id: "7x7", title: "7×7 一周轻胶囊", itemTarget: 7, dayTarget: 7, desc: "7 件精简单品搞定一周通勤" },
  "333": { id: "333", title: "Project 333 季度胶囊", itemTarget: 33, dayTarget: 90, desc: "33 件单品畅穿一整个季度" }
};

function isNeutralItem(item) {
  const colors = Array.isArray(item && item.colors) ? item.colors.join(" ") : String((item && item.colors) || "");
  return /白|黑|灰|米|卡其|藏青|燕麦|杏|棕/.test(colors);
}

function selectChallengeGarments(wardrobeItems, templateId = "10x10") {
  const tpl = CHALLENGE_TEMPLATES[templateId] || CHALLENGE_TEMPLATES["10x10"];
  const pool = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && item.id && !item.sold && !item.inLaundry
  );

  const sorted = pool.slice().sort((a, b) => {
    const nDiff = (isNeutralItem(b) ? 1 : 0) - (isNeutralItem(a) ? 1 : 0);
    if (nDiff !== 0) return nDiff;
    return Number(b.wearCount || 0) - Number(a.wearCount || 0);
  });

  const chosen = [];
  const pickedIds = new Set();
  const quotas = [
    { cat: "tops", ratio: 0.4 },
    { cat: "bottoms", ratio: 0.25 },
    { cat: "outerwear", ratio: 0.15 },
    { cat: "shoes", ratio: 0.1 },
    { cat: "dresses", ratio: 0.1 }
  ];

  quotas.forEach(({ cat, ratio }) => {
    const need = Math.max(1, Math.round(tpl.itemTarget * ratio));
    const matches = sorted.filter((i) => i.category === cat && !pickedIds.has(i.id)).slice(0, need);
    matches.forEach((m) => {
      if (chosen.length < tpl.itemTarget) {
        pickedIds.add(m.id);
        chosen.push(m);
      }
    });
  });

  sorted.forEach((item) => {
    if (chosen.length < tpl.itemTarget && !pickedIds.has(item.id)) {
      pickedIds.add(item.id);
      chosen.push(item);
    }
  });

  return {
    template: tpl,
    items: chosen,
    selectedCount: chosen.length,
    shortfall: Math.max(0, tpl.itemTarget - chosen.length)
  };
}

function evaluateChallengeProgress(outfitRecords, templateId = "10x10") {
  const tpl = CHALLENGE_TEMPLATES[templateId] || CHALLENGE_TEMPLATES["10x10"];
  const distinctDates = new Set();
  const usedItems = new Set();

  (Array.isArray(outfitRecords) ? outfitRecords : []).forEach((rec) => {
    if (!rec || typeof rec !== "object") return;
    const dateKey = String(rec.date || "").slice(0, 10);
    if (dateKey) distinctDates.add(dateKey);
    [rec.topId, rec.bottomId].concat(Array.isArray(rec.extraItemIds) ? rec.extraItemIds : []).forEach((id) => {
      const clean = String(id || "").trim();
      if (clean) usedItems.add(clean);
    });
  });

  const completedDays = Math.min(tpl.dayTarget, distinctDates.size);
  const progressPct = Math.round((completedDays / tpl.dayTarget) * 100);
  const completed = completedDays >= tpl.dayTarget;

  return {
    templateId: tpl.id,
    title: tpl.title,
    completedDays,
    dayTarget: tpl.dayTarget,
    remainingDays: Math.max(0, tpl.dayTarget - completedDays),
    uniqueItemsUsed: usedItems.size,
    progressPct,
    completed,
    summaryText: completed
      ? `${tpl.title} 已达成（${completedDays}/${tpl.dayTarget} 天）`
      : `${tpl.title}：已完成 ${completedDays}/${tpl.dayTarget} 天（${progressPct}%）`
  };
}

module.exports = {
  CHALLENGE_TEMPLATES,
  selectChallengeGarments,
  evaluateChallengeProgress
};
