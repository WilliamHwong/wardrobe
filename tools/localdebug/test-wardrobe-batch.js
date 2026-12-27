"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  COLOR_PALETTE_GROUPS,
  resolveColorPaletteId,
  matchColorPalette,
  applyBatchSeasonTag,
  applyBatchIdleFlag,
  applyBatchDelete,
  findSimilarWardrobeItems
} = require("../../miniprogram/utils/wardrobe-batch");

const sampleItems = [
  { id: "1", title: "黑色针织开衫", category: "tops", subCategory: "针织衫", colors: ["黑色"], season: ["秋"], isIdle: false },
  { id: "2", title: "米白直筒牛仔裤", category: "bottoms", subCategory: "牛仔裤", colors: ["米白"], season: ["春"], isIdle: false },
  { id: "3", title: "藏青风衣外套", category: "outerwear", subCategory: "风衣", colors: ["藏青"], season: ["秋"], isIdle: true },
  { id: "4", title: "炭黑圆领针织衫", category: "tops", subCategory: "针织衫", colors: ["炭黑"], season: ["冬"], isIdle: false }
];

test("COLOR_PALETTE_GROUPS and matchColorPalette filter garments by color family", () => {
  assert.ok(COLOR_PALETTE_GROUPS.length >= 6);
  assert.equal(resolveColorPaletteId(sampleItems[0]), "neutral");
  assert.equal(resolveColorPaletteId(sampleItems[1]), "earth");
  assert.equal(resolveColorPaletteId(sampleItems[2]), "blue");

  assert.equal(sampleItems.filter((i) => matchColorPalette(i, "all")).length, 4);
  assert.equal(sampleItems.filter((i) => matchColorPalette(i, "neutral")).length, 2);
  assert.equal(sampleItems.filter((i) => matchColorPalette(i, "blue")).length, 1);
});

test("batch season tagging, idle toggling, and deletion update selected items immutably", () => {
  const tagged = applyBatchSeasonTag(sampleItems, { "1": true, "2": true }, "冬", "2026-12-27T00:00:00Z");
  assert.equal(tagged.updatedCount, 2);
  assert.deepEqual(tagged.items[0].season, ["秋", "冬"]);
  assert.deepEqual(tagged.items[1].season, ["春", "冬"]);
  // Unselected item untouched
  assert.deepEqual(tagged.items[2].season, ["秋"]);

  const idled = applyBatchIdleFlag(tagged.items, ["1"], true, "2026-12-27T00:00:00Z");
  assert.equal(idled.updatedCount, 1);
  assert.equal(idled.items[0].isIdle, true);

  const deleted = applyBatchDelete(idled.items, ["1", "3"], { "1": true, "4": true });
  assert.equal(deleted.removedCount, 2);
  assert.deepEqual(deleted.items.map((i) => i.id), ["2", "3"]);
  assert.deepEqual(deleted.favorites, ["3"]);
});

test("findSimilarWardrobeItems warns on same-category same-palette duplicate garments", () => {
  const res = findSimilarWardrobeItems(sampleItems, {
    id: "new-99",
    title: "黑色修身针织衫",
    category: "tops",
    subCategory: "针织衫",
    colors: ["黑色"]
  });
  assert.equal(res.matches.length, 2);
  assert.ok(res.summary.includes("2 件相似单品"));

  // Different category should not false-positive
  const shoesRes = findSimilarWardrobeItems(sampleItems, {
    id: "new-100",
    title: "黑色乐福鞋",
    category: "shoes",
    colors: ["黑色"]
  });
  assert.equal(shoesRes.matches.length, 0);
  assert.equal(shoesRes.summary, "");
});
