"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { analyzeWardrobeGaps } = require("../../miniprogram/utils/wardrobe-gap");

test("analyzeWardrobeGaps detects missing outerwear, shoes, and weak seasons", () => {
  const sparse = [
    { id: "1", title: "白色衬衫", category: "tops", colors: ["白色"], season: ["春", "夏"] },
    { id: "2", title: "红色T恤", category: "tops", colors: ["红色"], season: ["夏"] },
    { id: "3", title: "绿色卫衣", category: "tops", colors: ["绿色"], season: ["春"] },
    { id: "4", title: "紫色毛衣", category: "tops", colors: ["紫色"], season: ["秋"] },
    { id: "5", title: "粉色针织衫", category: "tops", colors: ["粉色"], season: ["春"] },
    { id: "6", title: "黄色长裙", category: "bottoms", colors: ["黄色"], season: ["夏"] }
  ];

  const report = analyzeWardrobeGaps(sparse);
  assert.ok(report.score < 80);
  assert.equal(report.recommendations.length, 3);
  const categories = report.recommendations.map((r) => r.category);
  assert.ok(categories.includes("outerwear") || categories.includes("shoes"));
  assert.equal(report.seasonCounts["冬"], 0);
});

test("analyzeWardrobeGaps rewards a balanced capsule wardrobe with high score", () => {
  const balanced = [
    { id: "1", title: "白色衬衫", category: "tops", colors: ["米白"], season: ["四季"] },
    { id: "2", title: "黑色针织衫", category: "tops", colors: ["黑色"], season: ["秋", "冬"] },
    { id: "3", title: "雾蓝T恤", category: "tops", colors: ["雾蓝"], season: ["春", "夏"] },
    { id: "4", title: "直筒西装裤", category: "bottoms", colors: ["炭灰"], season: ["四季"] },
    { id: "5", title: "丹宁牛仔裤", category: "bottoms", colors: ["牛仔蓝"], season: ["四季"] },
    { id: "6", title: "卡其风衣", category: "outerwear", colors: ["卡其"], season: ["春", "秋"] },
    { id: "7", title: "黑色羽绒服", category: "outerwear", colors: ["黑色"], season: ["冬"] },
    { id: "8", title: "黑色乐福鞋", category: "shoes", colors: ["黑色"], season: ["四季"] },
    { id: "9", title: "米白运动鞋", category: "shoes", colors: ["米白"], season: ["四季"] }
  ];

  const report = analyzeWardrobeGaps(balanced);
  assert.equal(report.score, 100);
  assert.equal(report.recommendations.length, 0);
  assert.match(report.summary, /100 分/);
});
