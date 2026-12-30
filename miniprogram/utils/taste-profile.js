// Pure personal aesthetic preference feedback flywheel (implicit wear/replace/skip weight learning).
"use strict";

const FEEDBACK_WEIGHTS = {
  wear_confirm: 3,
  slot_keep: 1,
  slot_replace_out: -1,
  slot_replace_in: 1.5,
  batch_skip: -2
};

const WEIGHT_MIN = -20;
const WEIGHT_MAX = 40;

function clampWeight(value) {
  const num = Number(value) || 0;
  return Math.round(Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, num)) * 100) / 100;
}

function createEmptyTasteProfile() {
  return {
    version: 1,
    totalEvents: 0,
    colorWeights: {},
    styleWeights: {},
    itemWeights: {},
    sceneWeights: {},
    updatedAt: ""
  };
}

function normalizeTasteProfile(raw) {
  const base = createEmptyTasteProfile();
  if (!raw || typeof raw !== "object") return base;
  return {
    version: 1,
    totalEvents: Math.max(0, Math.floor(Number(raw.totalEvents) || 0)),
    colorWeights: Object.assign({}, raw.colorWeights && typeof raw.colorWeights === "object" ? raw.colorWeights : {}),
    styleWeights: Object.assign({}, raw.styleWeights && typeof raw.styleWeights === "object" ? raw.styleWeights : {}),
    itemWeights: Object.assign({}, raw.itemWeights && typeof raw.itemWeights === "object" ? raw.itemWeights : {}),
    sceneWeights: Object.assign({}, raw.sceneWeights && typeof raw.sceneWeights === "object" ? raw.sceneWeights : {}),
    updatedAt: String(raw.updatedAt || "")
  };
}

function bumpMap(map, key, delta) {
  const cleanKey = String(key || "").trim();
  if (!cleanKey || !Number.isFinite(delta) || delta === 0) return;
  map[cleanKey] = clampWeight((Number(map[cleanKey]) || 0) + delta);
}

function extractTags(item, field) {
  if (!item || typeof item !== "object") return [];
  const val = item[field];
  if (Array.isArray(val)) return val.map((x) => String(x || "").trim()).filter(Boolean);
  if (typeof val === "string" && val.trim()) {
    return val.split(/[、,，/\s]+/).map((x) => x.trim()).filter(Boolean);
  }
  return [];
}

function applyItemsSignal(profile, items, delta, sceneId) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  list.forEach((item) => {
    if (item.id) bumpMap(profile.itemWeights, item.id, delta);
    extractTags(item, "colors").forEach((c) => bumpMap(profile.colorWeights, c, delta));
    extractTags(item, "styles").forEach((s) => bumpMap(profile.styleWeights, s, delta));
  });
  if (sceneId && delta > 0) {
    bumpMap(profile.sceneWeights, sceneId, delta * 0.5);
  }
}

function recordTasteFeedback(rawProfile, eventType, payload = {}) {
  const next = normalizeTasteProfile(rawProfile);
  const type = String(eventType || "").trim();
  const sceneId = String((payload && payload.sceneId) || "").trim();
  const nowIso = String((payload && payload.nowIso) || new Date().toISOString());

  if (type === "slot_replace") {
    if (payload.replacedItem) {
      applyItemsSignal(next, [payload.replacedItem], FEEDBACK_WEIGHTS.slot_replace_out, sceneId);
    }
    if (payload.chosenItem) {
      applyItemsSignal(next, [payload.chosenItem], FEEDBACK_WEIGHTS.slot_replace_in, sceneId);
    }
    next.totalEvents += 1;
    next.updatedAt = nowIso;
    return next;
  }

  const delta = FEEDBACK_WEIGHTS[type];
  if (typeof delta !== "number") return next;

  const items = Array.isArray(payload.items) ? payload.items : payload.item ? [payload.item] : [];
  applyItemsSignal(next, items, delta, sceneId);
  next.totalEvents += 1;
  next.updatedAt = nowIso;
  return next;
}

function scoreItemByTaste(rawProfile, item, sceneId = "") {
  const profile = normalizeTasteProfile(rawProfile);
  if (!item || typeof item !== "object" || profile.totalEvents === 0) {
    return { boost: 0, matchedColor: "", matchedStyle: "" };
  }

  let rawScore = 0;
  let bestColor = "";
  let bestColorWeight = 0;
  let bestStyle = "";
  let bestStyleWeight = 0;

  if (item.id && typeof profile.itemWeights[item.id] === "number") {
    rawScore += profile.itemWeights[item.id] * 0.8;
  }

  extractTags(item, "colors").forEach((c) => {
    const w = Number(profile.colorWeights[c]) || 0;
    rawScore += w * 0.55;
    if (w > bestColorWeight) {
      bestColorWeight = w;
      bestColor = c;
    }
  });

  extractTags(item, "styles").forEach((s) => {
    const w = Number(profile.styleWeights[s]) || 0;
    rawScore += w * 0.65;
    if (w > bestStyleWeight) {
      bestStyleWeight = w;
      bestStyle = s;
    }
  });

  if (sceneId && typeof profile.sceneWeights[sceneId] === "number") {
    rawScore += Math.min(4, profile.sceneWeights[sceneId] * 0.15);
  }

  const boost = Math.round(Math.max(-15, Math.min(25, rawScore)) * 10) / 10;
  return { boost, matchedColor: bestColor, matchedStyle: bestStyle };
}

function rankOutfitsByTaste(rawProfile, candidates, sceneId = "") {
  const profile = normalizeTasteProfile(rawProfile);
  return (Array.isArray(candidates) ? candidates : [])
    .map((candidate, index) => {
      const items = Array.isArray(candidate && candidate.items) ? candidate.items : [];
      const itemScores = items.map((it) => scoreItemByTaste(profile, it, sceneId));
      const avgBoost = itemScores.length
        ? Math.round((itemScores.reduce((sum, s) => sum + s.boost, 0) / itemScores.length) * 10) / 10
        : 0;
      const baseScore = Number((candidate && candidate.baseScore) || 75);
      const finalScore = Math.round(Math.max(0, Math.min(100, baseScore + avgBoost)) * 10) / 10;
      const topColor = (itemScores.find((s) => s.matchedColor) || {}).matchedColor || "";
      const topStyle = (itemScores.find((s) => s.matchedStyle) || {}).matchedStyle || "";
      const reason = topColor
        ? `契合你的偏好色系「${topColor}」`
        : topStyle
          ? `贴合你常选风格「${topStyle}」`
          : avgBoost < -2
            ? "为你探索新色系组合"
            : "均衡百搭推荐";

      return Object.assign({}, candidate, {
        tasteBoost: avgBoost,
        finalScore,
        tasteReason: reason,
        _origIndex: index
      });
    })
    .sort((a, b) => (b.finalScore !== a.finalScore ? b.finalScore - a.finalScore : a._origIndex - b._origIndex))
    .map((entry) => {
      const copy = Object.assign({}, entry);
      delete copy._origIndex;
      return copy;
    });
}

function topWeightedKeys(weightMap, limit, positiveOnly) {
  return Object.entries(weightMap || {})
    .filter(([, v]) => (positiveOnly ? Number(v) > 0 : Number(v) < 0))
    .sort((a, b) => (positiveOnly ? Number(b[1]) - Number(a[1]) : Number(a[1]) - Number(b[1])))
    .slice(0, limit)
    .map(([k]) => k);
}

function summarizeTasteProfile(rawProfile) {
  const profile = normalizeTasteProfile(rawProfile);
  const topColors = topWeightedKeys(profile.colorWeights, 3, true);
  const topStyles = topWeightedKeys(profile.styleWeights, 2, true);
  const avoidedColors = topWeightedKeys(profile.colorWeights, 2, false);

  let levelLabel = "初始学习中";
  if (profile.totalEvents >= 15) levelLabel = "深度默契";
  else if (profile.totalEvents >= 5) levelLabel = "逐步懂你";

  let summaryText = "多点击「确认穿搭」或微调单品，AI 会逐步记住你的配色与风格偏好";
  if (topColors.length || topStyles.length) {
    const parts = [];
    if (topColors.length) parts.push(`偏爱 ${topColors.join(" / ")}`);
    if (topStyles.length) parts.push(`常穿 ${topStyles.join(" / ")}`);
    summaryText = parts.join(" · ");
  }

  return {
    levelLabel,
    totalEvents: profile.totalEvents,
    topColors,
    topStyles,
    avoidedColors,
    summaryText
  };
}

module.exports = {
  FEEDBACK_WEIGHTS,
  createEmptyTasteProfile,
  normalizeTasteProfile,
  recordTasteFeedback,
  scoreItemByTaste,
  rankOutfitsByTaste,
  summarizeTasteProfile
};
