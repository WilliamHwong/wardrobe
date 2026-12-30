// Pure 7-day weekly outfit planner matching wardrobe items to daily temperature forecasts.
"use strict";

const WEEKDAY_LABELS = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];

function classifyTempBand(tempC) {
  const t = Number(tempC);
  if (!Number.isFinite(t)) return "warm";
  if (t >= 26) return "hot";
  if (t >= 19) return "warm";
  if (t >= 11) return "cool";
  return "cold";
}

function itemMatchesBand(item, band) {
  const seasons = Array.isArray(item && item.seasons)
    ? item.seasons.map((s) => String(s).trim().toLowerCase())
    : [];
  const seasonText = [String((item && item.season) || ""), seasons.join(" ")].join(" ").toLowerCase();
  if (!seasonText.trim()) return true;
  if (band === "hot") return /夏|summer|四季|all/.test(seasonText);
  if (band === "cold") return /冬|winter|秋|autumn|四季|all/.test(seasonText);
  if (band === "cool") return /春|秋|spring|autumn|冬|四季|all/.test(seasonText);
  return /春|夏|秋|spring|summer|autumn|四季|all/.test(seasonText);
}

function pickNextCandidate(pool, usageCounts, band) {
  if (!pool.length) return null;
  const matched = pool.filter((item) => itemMatchesBand(item, band));
  const candidates = matched.length ? matched : pool;
  const sorted = candidates.slice().sort((a, b) => {
    const usedA = usageCounts[a.id] || 0;
    const usedB = usageCounts[b.id] || 0;
    if (usedA !== usedB) return usedA - usedB;
    return Number(a.wearCount || 0) - Number(b.wearCount || 0);
  });
  const chosen = sorted[0];
  if (chosen && chosen.id) {
    usageCounts[chosen.id] = (usageCounts[chosen.id] || 0) + 1;
  }
  return chosen || null;
}

function computePlanStats(days) {
  const counts = Object.create(null);
  let totalSlots = 0;
  let filledDays = 0;

  (Array.isArray(days) ? days : []).forEach((day) => {
    if (!day) return;
    const picked = [day.dress, day.top, day.bottom, day.outerwear, day.shoes].filter(Boolean);
    if (picked.length > 0) filledDays += 1;
    picked.forEach((item) => {
      if (!item || !item.id) return;
      totalSlots += 1;
      counts[item.id] = (counts[item.id] || 0) + 1;
    });
  });

  const uniqueItemCount = Object.keys(counts).length;
  const repeatCount = Math.max(0, totalSlots - uniqueItemCount);
  const coveragePct = days.length ? Math.round((filledDays / days.length) * 100) : 0;

  return { uniqueItemCount, repeatCount, filledDays, coveragePct };
}

function buildWeeklyPlan(wardrobeItems, forecastDays, options = {}) {
  const dayCount = Math.min(7, Math.max(1, Math.floor(Number(options.days) || 7)));
  const available = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && item.id && !item.sold && !item.inLaundry
  );

  const tops = available.filter((i) => i.category === "tops");
  const bottoms = available.filter((i) => i.category === "bottoms");
  const outerwear = available.filter((i) => i.category === "outerwear");
  const dresses = available.filter((i) => i.category === "dresses");
  const shoes = available.filter((i) => i.category === "shoes");

  const usageCounts = Object.create(null);
  const forecasts = Array.isArray(forecastDays) ? forecastDays : [];
  const days = [];

  for (let idx = 0; idx < dayCount; idx += 1) {
    const fc = forecasts[idx] || {};
    const tempC = Number.isFinite(Number(fc.tempC)) ? Number(fc.tempC) : 20;
    const band = classifyTempBand(tempC);
    const label = String(fc.label || WEEKDAY_LABELS[idx % WEEKDAY_LABELS.length]);
    const date = String(fc.date || "").trim();

    let dress = null;
    let top = null;
    let bottom = null;

    const preferDress = dresses.length > 0 && (band === "hot" || band === "warm") && idx % 3 === 2;
    if (preferDress) {
      dress = pickNextCandidate(dresses, usageCounts, band);
    }
    if (!dress) {
      top = pickNextCandidate(tops, usageCounts, band);
      bottom = pickNextCandidate(bottoms, usageCounts, band);
    }

    const coat = band === "cool" || band === "cold" ? pickNextCandidate(outerwear, usageCounts, band) : null;
    const shoe = pickNextCandidate(shoes, usageCounts, band);

    days.push({
      dayIndex: idx,
      label,
      date,
      tempC,
      tempBand: band,
      weather: String(fc.weather || "").trim(),
      dress,
      top,
      bottom,
      outerwear: coat,
      shoes: shoe
    });
  }

  const stats = computePlanStats(days);
  return Object.assign({ days }, stats);
}

function swapDayOutfit(plan, dayIndex, slot, replacementItem) {
  const allowedSlots = ["top", "bottom", "outerwear", "dress", "shoes"];
  if (!plan || !Array.isArray(plan.days) || !allowedSlots.includes(slot)) {
    return plan;
  }
  const idx = Math.floor(Number(dayIndex));
  if (idx < 0 || idx >= plan.days.length) return plan;

  const nextDays = plan.days.map((day, i) => {
    if (i !== idx) return day;
    const updated = Object.assign({}, day, { [slot]: replacementItem || null });
    if (slot === "dress" && replacementItem) {
      updated.top = null;
      updated.bottom = null;
    } else if ((slot === "top" || slot === "bottom") && replacementItem) {
      updated.dress = null;
    }
    return updated;
  });

  const stats = computePlanStats(nextDays);
  return Object.assign({}, plan, { days: nextDays }, stats);
}

function summarizeWeeklyPlan(plan) {
  if (!plan || !Array.isArray(plan.days) || !plan.days.length) {
    return "暂无周穿搭计划";
  }
  return `已规划 ${plan.filledDays}/${plan.days.length} 天，共动用 ${plan.uniqueItemCount} 件不重复单品（复用 ${plan.repeatCount} 次）`;
}

module.exports = {
  WEEKDAY_LABELS,
  classifyTempBand,
  buildWeeklyPlan,
  swapDayOutfit,
  summarizeWeeklyPlan
};
