"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { analyzeWardrobeGaps } = require("../../miniprogram/utils/wardrobe-gap");

test("analyzeWardrobeGaps handles empty wardrobe and all-neutral accent recommendation", () => {
  const empty = analyzeWardrobeGaps([]);
  assert.equal(empty.score, 0);
  assert.equal(empty.recommendations.length, 3);

  const allNeutral = [
    { id: "1", title: "白T", category: "tops", colors: ["白色"], season: ["四季"] },
    { id: "2", title: "黑衫", category: "tops", colors: ["黑色"], season: ["四季"] },
    { id: "3", title: "灰卫衣", category: "tops", colors: ["灰色"], season: ["四季"] },
    { id: "4", title: "黑裤", category: "bottoms", colors: ["黑色"], season: ["四季"] },
    { id: "5", title: "米裤", category: "bottoms", colors: ["米色"], season: ["四季"] },
    { id: "6", title: "卡其大衣", category: "outerwear", colors: ["卡其"], season: ["四季"] },
    { id: "7", title: "黑外套", category: "outerwear", colors: ["黑色"], season: ["四季"] },
    { id: "8", title: "黑鞋", category: "shoes", colors: ["黑色"], season: ["四季"] },
    { id: "9", title: "白鞋", category: "shoes", colors: ["白色"], season: ["四季"] }
  ];
  const neutralRes = analyzeWardrobeGaps(allNeutral, { limit: 2 });
  assert.equal(neutralRes.recommendations.length, 1);
  assert.equal(neutralRes.recommendations[0].id, "gap-color-accent");
});
