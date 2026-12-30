// Pure outfit repetition fatigue detector & 14-day styling freshness scorer.
"use strict";

function extractRecordItemIds(rec) {
  if (!rec || typeof rec !== "object") return [];
  const ids = [];
  if (rec.topId) ids.push(String(rec.topId).trim());
  if (rec.bottomId) ids.push(String(rec.bottomId).trim());
  if (Array.isArray(rec.extraItemIds)) {
    rec.extraItemIds.forEach((id) => {
      const clean = String(id || "").trim();
      if (clean) ids.push(clean);
    });
  }
  return Array.from(new Set(ids.filter(Boolean)));
}

function evaluateOutfitFatigue(outfitRecords, wardrobeItems = [], options = {}) {
  const windowSize = Math.max(3, Math.floor(Number(options.recentLimit) || 14));
  const recent = (Array.isArray(outfitRecords) ? outfitRecords : [])
    .filter((r) => r && typeof r === "object")
    .slice(0, windowSize);

  if (!recent.length) {
    return {
      recentCount: 0,
      freshnessScore: 100,
      consecutiveDuplicate: false,
      overusedItems: [],
      summaryText: "开始记录每日穿搭后，自动追踪近 14 天穿搭新鲜度"
    };
  }

  const titleMap = Object.create(null);
  (Array.isArray(wardrobeItems) ? wardrobeItems : []).forEach((item) => {
    if (item && item.id) {
      titleMap[String(item.id)] = String(item.title || item.name || "未命名单品").trim();
    }
  });

  const itemFreq = Object.create(null);
  const comboKeys = [];

  recent.forEach((rec) => {
    const ids = extractRecordItemIds(rec).sort();
    comboKeys.push(ids.join("|") || String(rec.lookName || ""));
    ids.forEach((id) => {
      itemFreq[id] = (itemFreq[id] || 0) + 1;
    });
  });

  let consecutiveDuplicate = false;
  for (let i = 1; i < comboKeys.length; i += 1) {
    if (comboKeys[i] && comboKeys[i] === comboKeys[i - 1]) {
      consecutiveDuplicate = true;
      break;
    }
  }

  const overusedItems = Object.entries(itemFreq)
    .filter(([, count]) => count >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, count]) => ({
      id,
      title: titleMap[id] || id,
      recentCount: count
    }));

  const uniqueCombos = new Set(comboKeys.filter(Boolean)).size;
  const comboVarietyRatio = comboKeys.length ? uniqueCombos / comboKeys.length : 1;
  let freshnessScore = Math.round(comboVarietyRatio * 100);
  if (consecutiveDuplicate) freshnessScore -= 12;
  freshnessScore -= Math.min(20, overusedItems.length * 6);
  freshnessScore = Math.max(10, Math.min(100, freshnessScore));

  let summaryText = `近 ${recent.length} 次穿搭新鲜度 ${freshnessScore} 分 · 搭配很有变化感`;
  if (overusedItems.length) {
    summaryText = `近 ${recent.length} 次穿搭新鲜度 ${freshnessScore} 分 · 「${overusedItems[0].title}」已连穿 ${overusedItems[0].recentCount} 次，建议换换口味`;
  } else if (consecutiveDuplicate) {
    summaryText = `近 ${recent.length} 次穿搭新鲜度 ${freshnessScore} 分 · 检测到连续重复造型，明天试试新组合`;
  }

  return {
    recentCount: recent.length,
    freshnessScore,
    consecutiveDuplicate,
    overusedItems,
    summaryText
  };
}

module.exports = {
  evaluateOutfitFatigue
};
