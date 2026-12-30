"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { estimateLuggageWeightKg, buildTravelCapsule } = require("../../miniprogram/utils/travel-capsule");

const sampleItems = [
  { id: "t1", title: "白衬衫", category: "tops", colors: ["白色"], wearCount: 10 },
  { id: "t2", title: "米色针织", category: "tops", colors: ["米色"], wearCount: 8 },
  { id: "t3", title: "黑色打底", category: "tops", colors: ["黑色"], wearCount: 5 },
  { id: "t4", title: "亮粉卫衣", category: "tops", colors: ["粉色"], wearCount: 2 },
  { id: "b1", title: "藏青西裤", category: "bottoms", colors: ["藏青"], wearCount: 9 },
  { id: "b2", title: "牛仔裤", category: "bottoms", colors: ["蓝色"], wearCount: 6 },
  { id: "o1", title: "卡其风衣", category: "outerwear", colors: ["卡其"], wearCount: 7 },
  { id: "d1", title: "法式连衣裙", category: "dresses", colors: ["米色"], wearCount: 3 },
  { id: "s1", title: "小白鞋", category: "shoes", colors: ["白色"], wearCount: 12 },
  { id: "l1", title: "清洗中的白T", category: "tops", colors: ["白色"], inLaundry: true }
];

test("estimateLuggageWeightKg calculates realistic luggage weight", () => {
  const kg = estimateLuggageWeightKg([
    { category: "tops" },
    { category: "bottoms" },
    { category: "shoes" }
  ]);
  assert.equal(kg, 1.42);
});

test("buildTravelCapsule optimizes neutral versatile items and skips laundry", () => {
  const capsule = buildTravelCapsule(sampleItems, { days: 5, minTempC: 16 });
  assert.ok(capsule.itemCount >= 5);
  assert.ok(capsule.combinationCount >= 5);
  assert.ok(capsule.estimatedWeightKg > 0);
  assert.equal(capsule.breakdown.outerwear, 1);
  assert.equal(capsule.items.some((i) => i.id === "l1"), false);
  assert.match(capsule.summaryText, /5 天极简胶囊/);
});
