// Pure seasonal wardrobe rotation planner & fabric-aware storage care advisor.
"use strict";

const SEASON_ORDER = ["春", "夏", "秋", "冬"];

const NEXT_SEASON_MAP = {
  春: "夏",
  夏: "秋",
  秋: "冬",
  冬: "春"
};

const OPPOSITE_SEASON_MAP = {
  春: "冬",
  夏: "冬",
  秋: "夏",
  冬: "夏"
};

function inferCurrentSeason(monthInput) {
  const month = Number(monthInput);
  const m = Number.isFinite(month) && month >= 1 && month <= 12 ? Math.floor(month) : new Date().getMonth() + 1;
  if (m >= 3 && m <= 5) return "春";
  if (m >= 6 && m <= 8) return "夏";
  if (m >= 9 && m <= 11) return "秋";
  return "冬";
}

function normalizeItemSeasons(item) {
  const raw = Array.isArray(item && item.season)
    ? item.season
    : Array.isArray(item && item.seasons)
      ? item.seasons
      : String((item && item.season) || "")
          .split(/[、,，/\s]+/)
          .filter(Boolean);
  const matched = [];
  const joined = raw.join(" ").toLowerCase();
  if (/四季|全年|all/.test(joined)) return SEASON_ORDER.slice();
  if (/春|spring/.test(joined)) matched.push("春");
  if (/夏|summer/.test(joined)) matched.push("夏");
  if (/秋|autumn|fall/.test(joined)) matched.push("秋");
  if (/冬|winter/.test(joined)) matched.push("冬");
  return matched;
}

function getStorageCareAdvice(item) {
  const text = [item && item.material, item && item.title, item && item.name, item && item.category]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (/羽绒|鹅绒|鸭绒|down/.test(text)) {
    return "羽绒类切勿长期真空压缩，建议透气防尘袋悬挂或平放收纳";
  }
  if (/羊毛|羊绒|毛呢|wool|cashmere/.test(text)) {
    return "羊毛/羊绒请彻底晾干并搭配雪松木/防虫片折叠平放，避免衣架拉变形";
  }
  if (/真丝|桑蚕丝|silk/.test(text)) {
    return "真丝单品需避光防潮，使用软包衣架单独悬挂防止勾丝";
  }
  if (/真皮|皮衣|麂皮|leather|suede/.test(text)) {
    return "皮具/皮衣存放前轻拭护理油，套透气布袋避开潮湿";
  }
  return "洗净完全晾干后按品类折叠放入收纳箱，内置除湿袋防霉";
}

function buildSeasonalRotationPlan(wardrobeItems, options = {}) {
  const currentSeason = SEASON_ORDER.includes(options.season)
    ? options.season
    : inferCurrentSeason(options.month);
  const upcomingSeason = NEXT_SEASON_MAP[currentSeason];
  const offSeason = OPPOSITE_SEASON_MAP[currentSeason];

  const activeItems = [];
  const packAwayItems = [];
  const bringOutItems = [];
  const careTips = [];
  const seenTips = new Set();

  (Array.isArray(wardrobeItems) ? wardrobeItems : []).forEach((item) => {
    if (!item || typeof item !== "object" || item.sold) return;
    const seasons = normalizeItemSeasons(item);
    const title = String(item.title || item.name || "未命名单品").trim();
    const base = {
      id: String(item.id || "").trim(),
      title,
      category: String(item.category || "").trim(),
      seasons
    };

    if (!seasons.length || seasons.includes(currentSeason)) {
      activeItems.push(base);
      return;
    }

    if (seasons.includes(offSeason) && !seasons.includes(upcomingSeason)) {
      const storageTip = getStorageCareAdvice(item);
      packAwayItems.push(Object.assign({}, base, { storageTip }));
      if (!seenTips.has(storageTip)) {
        seenTips.add(storageTip);
        careTips.push(storageTip);
      }
      return;
    }

    if (seasons.includes(upcomingSeason)) {
      bringOutItems.push(base);
      return;
    }

    const storageTip = getStorageCareAdvice(item);
    packAwayItems.push(Object.assign({}, base, { storageTip }));
    if (!seenTips.has(storageTip)) {
      seenTips.add(storageTip);
      careTips.push(storageTip);
    }
  });

  return {
    currentSeason,
    upcomingSeason,
    offSeason,
    activeCount: activeItems.length,
    packAwayCount: packAwayItems.length,
    bringOutCount: bringOutItems.length,
    activeItems,
    packAwayItems,
    bringOutItems,
    careTips: careTips.slice(0, 3),
    summaryText: `当前${currentSeason}季主力 ${activeItems.length} 件 · 可收纳反季 ${packAwayItems.length} 件 · 备换${upcomingSeason}装 ${bringOutItems.length} 件`
  };
}

module.exports = {
  SEASON_ORDER,
  inferCurrentSeason,
  getStorageCareAdvice,
  buildSeasonalRotationPlan
};
