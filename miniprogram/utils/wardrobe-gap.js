// Smart wardrobe gap analyzer & shopping recommendation engine (zero wx dependency).
"use strict";

const { resolveColorPaletteId } = require("./wardrobe-batch");

const CAPSULE_TARGETS = [
  { category: "tops", label: "上装", minRatio: 0.25, minCount: 3, suggestion: "百搭基础内搭或衬衫（黑白米色系）" },
  { category: "bottoms", label: "下装", minRatio: 0.2, minCount: 2, suggestion: "垂感直筒西装裤或高腰牛仔裤" },
  { category: "outerwear", label: "外套", minRatio: 0.12, minCount: 2, suggestion: "春秋风衣或轻暖针织开衫" },
  { category: "shoes", label: "鞋履", minRatio: 0.1, minCount: 2, suggestion: "通勤乐福鞋或舒适小白鞋" }
];

const SEASONS = ["春", "夏", "秋", "冬"];

function normalizeSeasons(item) {
  const list = Array.isArray(item && item.season)
    ? item.season
    : Array.isArray(item && item.seasons)
      ? item.seasons
      : [];
  const joined = list.join(" ");
  if (joined.includes("四季") || joined.includes("全年")) {
    return SEASONS.slice();
  }
  return SEASONS.filter((s) => joined.includes(s));
}

/**
 * Evaluates wardrobe balance across category ratio, seasonal coverage, and color versatility,
 * returning a 0..100 capsule health score and Top-3 actionable shopping gap recommendations.
 */
function analyzeWardrobeGaps(items, options) {
  const opts = options || {};
  const maxRecommendations = Math.max(1, Number(opts.limit || 3));
  const list = (Array.isArray(items) ? items : []).filter((item) => item && typeof item === "object");
  const total = list.length;

  if (total === 0) {
    return {
      score: 0,
      summary: "衣橱尚未录入单品，建议从 1 件百搭上装、1 条基础下装和 1 双通勤鞋开始搭建。",
      categoryCounts: {},
      seasonCounts: { 春: 0, 夏: 0, 秋: 0, 冬: 0 },
      neutralRatio: 0,
      recommendations: [
        {
          id: "gap-starter-tops",
          priority: "high",
          title: "补齐基础百搭上装",
          category: "tops",
          reason: "衣橱暂无上装，建议先入手白衬衫或针织打底。",
          suggestedColors: ["米白", "黑色"]
        },
        {
          id: "gap-starter-bottoms",
          priority: "high",
          title: "补齐日常主力下装",
          category: "bottoms",
          reason: "1 条合身牛仔裤或直筒西装裤即可覆盖大部分日常场景。",
          suggestedColors: ["藏青", "炭灰"]
        },
        {
          id: "gap-starter-shoes",
          priority: "medium",
          title: "补齐舒适通勤鞋履",
          category: "shoes",
          reason: "百搭鞋履能把整套穿搭风格稳定下来。",
          suggestedColors: ["黑色", "米白"]
        }
      ].slice(0, maxRecommendations)
    };
  }

  const categoryCounts = {};
  const seasonCounts = { 春: 0, 夏: 0, 秋: 0, 冬: 0 };
  let neutralOrEarthCount = 0;
  let accentColorCount = 0;

  list.forEach((item) => {
    const cat = String(item.category || "tops").trim().toLowerCase() || "tops";
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;

    normalizeSeasons(item).forEach((s) => {
      seasonCounts[s] += 1;
    });

    const pal = resolveColorPaletteId(item);
    if (pal === "neutral" || pal === "earth") {
      neutralOrEarthCount += 1;
    } else if (pal) {
      accentColorCount += 1;
    }
  });

  const gaps = [];
  let penalty = 0;

  // 1. Category coverage gaps
  CAPSULE_TARGETS.forEach((target) => {
    const count = categoryCounts[target.category] || 0;
    const ratio = count / total;
    if (count < target.minCount || (total >= 8 && ratio < target.minRatio)) {
      const severity = count === 0 ? 18 : 10;
      penalty += severity;
      gaps.push({
        id: `gap-cat-${target.category}`,
        weight: count === 0 ? 100 : 75,
        priority: count === 0 ? "high" : "medium",
        title: `建议补充「${target.label}」单品`,
        category: target.category,
        reason: count === 0
          ? `当前衣橱还没有${target.label}，推荐优先入手${target.suggestion}。`
          : `目前${target.label}仅 ${count} 件（占 ${Math.round(ratio * 100)}%），搭配变化偏少，可补充${target.suggestion}。`,
        suggestedColors: neutralOrEarthCount / total < 0.4 ? ["米白", "黑色", "燕麦"] : ["藏青", "抹茶绿", "焦糖"]
      });
    }
  });

  // 2. Seasonal coverage gaps
  const weakSeasons = SEASONS.filter((s) => seasonCounts[s] === 0);
  if (weakSeasons.length > 0 && total >= 4) {
    penalty += Math.min(18, weakSeasons.length * 6);
    const seasonText = weakSeasons.join("、");
    gaps.push({
      id: `gap-season-${weakSeasons.join("-")}`,
      weight: 68,
      priority: weakSeasons.length >= 2 ? "high" : "medium",
      title: `补齐「${seasonText}季」应季衣物`,
      category: weakSeasons.includes("冬") ? "outerwear" : "tops",
      reason: `衣橱在${seasonText}季暂无明确标注单品，换季时容易出现“满柜子没衣服穿”。`,
      suggestedColors: ["燕麦", "炭灰", "藏青"]
    });
  }

  // 3. Color balance gaps
  const neutralRatio = Number((neutralOrEarthCount / total).toFixed(3));
  if (total >= 6 && neutralRatio < 0.35) {
    penalty += 10;
    gaps.push({
      id: "gap-color-base",
      weight: 60,
      priority: "medium",
      title: "补充 1～2 件中性基础色过渡单品",
      category: "tops",
      reason: `当前黑白灰/米咖中性色占比仅 ${Math.round(neutralRatio * 100)}%，补一件纯色基础款能显著提升彩色单品的互搭率。`,
      suggestedColors: ["米白", "黑色", "卡其"]
    });
  } else if (total >= 8 && accentColorCount === 0) {
    penalty += 6;
    gaps.push({
      id: "gap-color-accent",
      weight: 45,
      priority: "low",
      title: "点缀 1 件低饱和提亮色单品",
      category: "accessories",
      reason: "衣橱以基础中性色为主，加入一件雾霾蓝、橄榄绿或酒红单品即可轻松打破沉闷。",
      suggestedColors: ["雾霾蓝", "酒红", "抹茶绿"]
    });
  }

  gaps.sort((a, b) => b.weight - a.weight);
  const recommendations = gaps.slice(0, maxRecommendations).map((g) => ({
    id: g.id,
    priority: g.priority,
    title: g.title,
    category: g.category,
    reason: g.reason,
    suggestedColors: g.suggestedColors
  }));

  const score = Math.max(20, Math.min(100, 100 - penalty));
  const summary = recommendations.length
    ? `胶囊衣橱均衡度 ${score} 分，重点建议：${recommendations[0].title}。`
    : `胶囊衣橱均衡度 ${score} 分，品类、四季与色系分布都很健康，暂无需盲目购新。`;

  return {
    score,
    summary,
    categoryCounts,
    seasonCounts,
    neutralRatio,
    recommendations
  };
}

module.exports = {
  CAPSULE_TARGETS,
  analyzeWardrobeGaps
};
