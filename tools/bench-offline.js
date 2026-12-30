#!/usr/bin/env node
// Zero-dependency offline micro-benchmark for core Mini Program pure logic engines on a 200-item wardrobe.
"use strict";

const { performance } = require("node:perf_hooks");
const { analyzeWardrobeGaps } = require("../miniprogram/utils/wardrobe-gap");
const { rankOutfitsByTaste, recordTasteFeedback, createEmptyTasteProfile } = require("../miniprogram/utils/taste-profile");
const { buildWeeklyPlan } = require("../miniprogram/utils/weekly-planner");
const { parseOrderTextToDrafts } = require("../miniprogram/utils/order-import");
const { buildOotdPosterSpec } = require("../miniprogram/utils/poster-layout");

function makeSyntheticWardrobe(count = 200) {
  const categories = ["tops", "bottoms", "outerwear", "dresses", "shoes"];
  const colors = ["白色", "黑色", "米色", "蓝色", "卡其", "灰色", "绿色"];
  const seasons = [["春", "秋"], ["夏"], ["冬"], ["春", "夏", "秋", "冬"]];
  const items = [];
  for (let i = 0; i < count; i += 1) {
    items.push({
      id: `bench-${i + 1}`,
      title: `${colors[i % colors.length]}经典单品 ${i + 1}`,
      category: categories[i % categories.length],
      colors: [colors[i % colors.length]],
      seasons: seasons[i % seasons.length],
      styles: [i % 2 === 0 ? "极简通勤" : "温柔法式"],
      wearCount: i % 12,
      purchasePrice: String(150 + (i % 8) * 60)
    });
  }
  return items;
}

function measure(name, iterations, fn) {
  const times = [];
  for (let i = 0; i < iterations; i += 1) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const avg = times.reduce((s, x) => s + x, 0) / times.length;
  const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
  return {
    name,
    iterations,
    avgMs: Math.round(avg * 1000) / 1000,
    p95Ms: Math.round(p95 * 1000) / 1000
  };
}

function runOfflineBenchmarks(itemCount = 200, iterations = 30) {
  const wardrobe = makeSyntheticWardrobe(itemCount);
  let profile = createEmptyTasteProfile();
  profile = recordTasteFeedback(profile, "wear_confirm", { items: wardrobe.slice(0, 4), sceneId: "commute" });
  const candidates = Array.from({ length: 12 }, (_, idx) => ({
    id: `cand-${idx}`,
    baseScore: 75 + (idx % 10),
    items: [wardrobe[idx], wardrobe[idx + 20]]
  }));
  const sampleOrder = [
    "【2026新款】法式白色真丝衬衫 包邮 ¥299",
    "水洗浅蓝直筒牛仔裤 199元",
    "美利奴羊毛米色开衫 ¥399"
  ].join("\n");

  const results = [
    measure("wardrobe-gap (200 items)", iterations, () => analyzeWardrobeGaps(wardrobe)),
    measure("taste-profile rank (12 outfits)", iterations, () => rankOutfitsByTaste(profile, candidates, "commute")),
    measure("weekly-planner (7 days / 200 items)", iterations, () => buildWeeklyPlan(wardrobe, [], { days: 7 })),
    measure("order-import parse (3 lines / 200 existing)", iterations, () => parseOrderTextToDrafts(sampleOrder, wardrobe)),
    measure("poster-layout spec (4 items)", iterations, () => buildOotdPosterSpec({ themeId: "midnight", items: wardrobe.slice(0, 4) }))
  ];
  return { itemCount, iterations, results };
}

if (require.main === module) {
  const report = runOfflineBenchmarks();
  console.log(`AI Wardrobe Offline Benchmark (${report.itemCount} items, ${report.iterations} iterations):`);
  report.results.forEach((r) => {
    console.log(`  - ${r.name}: avg=${r.avgMs}ms  p95=${r.p95Ms}ms`);
  });
}

module.exports = { makeSyntheticWardrobe, runOfflineBenchmarks };
