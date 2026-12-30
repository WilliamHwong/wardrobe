"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { computePairabilityMap, findWardrobeIslands } = require("../../miniprogram/utils/outfit-islands");

test("computePairabilityMap and findWardrobeIslands detect isolated loud items and suggest rescues", () => {
  const items = [
    { id: "t1", title: "白衬衫", category: "tops", colors: ["白色"], wearCount: 10 },
    { id: "t2", title: "荧光绿短袖", category: "tops", colors: ["荧光绿"], wearCount: 0 },
    { id: "b1", title: "紫色短裙", category: "bottoms", colors: ["紫色"], wearCount: 1 },
    { id: "b2", title: "亮橙工装裤", category: "bottoms", colors: ["亮橙"], wearCount: 0 }
  ];
  const map = computePairabilityMap(items);
  assert.equal(map.t1, 2);
  assert.equal(map.t2, 0);

  const report = findWardrobeIslands(items, { maxPairCount: 0 });
  assert.equal(report.islandCount, 1);
  assert.equal(report.islands[0].id, "t2");
  assert.match(report.islands[0].rescueTip, /基础色下装/);
});
