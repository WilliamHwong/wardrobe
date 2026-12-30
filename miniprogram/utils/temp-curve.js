// Pure diurnal temperature-swing onion-layering advisor for daily weather cards.
"use strict";

function parseTempNumber(raw) {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  const match = String(raw || "").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const val = Number(match[0]);
  return Number.isFinite(val) ? val : null;
}

function sensitivityOffset(sensitivity) {
  const s = String(sensitivity || "").trim();
  if (/怕冷|偏冷|cold/i.test(s)) return -2;
  if (/怕热|偏热|hot/i.test(s)) return 2;
  return 0;
}

function computeTempSwingIndex(lowTempC, highTempC) {
  const low = parseTempNumber(lowTempC);
  const high = parseTempNumber(highTempC);
  if (low === null || high === null) {
    return { valid: false, low: null, high: null, swing: 0, level: "unknown" };
  }
  const minT = Math.min(low, high);
  const maxT = Math.max(low, high);
  const swing = Math.round((maxT - minT) * 10) / 10;
  let level = "mild";
  if (swing >= 12) level = "extreme";
  else if (swing >= 8) level = "large";
  return { valid: true, low: minT, high: maxT, swing, level };
}

function buildOnionLayerPlan(weatherData, sensitivity) {
  const w = weatherData && typeof weatherData === "object" ? weatherData : {};
  const info = computeTempSwingIndex(w.lowest, w.highest);
  if (!info.valid) {
    return {
      showBanner: false,
      swing: 0,
      level: "unknown",
      layers: [],
      bannerText: ""
    };
  }

  const offset = sensitivityOffset(sensitivity);
  const feltLow = info.low + offset;
  const feltHigh = info.high + offset;

  const layers = [];
  if (feltHigh >= 24) {
    layers.push("内层：透气短袖 / 轻薄衬衫");
  } else if (feltHigh >= 16) {
    layers.push("内层：长袖打底 / 轻针织");
  } else {
    layers.push("内层：保暖打底 + 中层针织/卫衣");
  }

  if (feltLow <= 10) {
    layers.push("外层：保暖大衣或羽绒外套（早晚防寒）");
  } else if (feltLow <= 18) {
    layers.push("外层：可脱卸风衣 / 西装 / 开衫");
  }

  const showBanner = info.swing >= 8;
  const bannerText = showBanner
    ? `早晚温差 ${info.swing}℃ · 洋葱叠穿：${feltLow <= 10 ? "保暖内搭 + 厚外套" : "轻薄内搭 + 可脱卸外套"}`
    : "";

  return {
    showBanner,
    swing: info.swing,
    level: info.level,
    layers,
    bannerText
  };
}

module.exports = {
  parseTempNumber,
  computeTempSwingIndex,
  buildOnionLayerPlan
};
