"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  inferCareProfile,
  evaluateGarmentCareStatus,
  toggleLaundryState,
  buildCareSummary
} = require("../../miniprogram/utils/garment-care");

test("inferCareProfile matches delicate fabrics, denim, close-fit, and outerwear", () => {
  assert.equal(inferCareProfile({ material: "100% 桑蚕丝", title: "真丝衬衫" }).id, "silk");
  assert.equal(inferCareProfile({ material: "美利奴羊毛" }).careType, "dry_clean");
  assert.equal(inferCareProfile({ title: "水洗牛仔外套" }).id, "denim");
  assert.equal(inferCareProfile({ title: "纯棉短袖T恤", category: "tops" }).recommendedWears, 1);
  assert.equal(inferCareProfile({ title: "卡其长款风衣", category: "outerwear" }).recommendedWears, 6);
});

test("evaluateGarmentCareStatus & toggleLaundryState transition cleanly and immutably", () => {
  const tee = { id: "g1", title: "白T恤", category: "tops", wearsSinceWash: 2 };
  const status1 = evaluateGarmentCareStatus(tee);
  assert.equal(status1.status, "needs_wash");
  assert.equal(status1.badgeText, "待清洗");

  const inBasket = toggleLaundryState(tee, true, "2026-12-30T10:00:00Z");
  assert.equal(tee.inLaundry, undefined);
  assert.equal(inBasket.inLaundry, true);
  assert.equal(evaluateGarmentCareStatus(inBasket).status, "in_laundry");

  const washed = toggleLaundryState(inBasket, false, "2026-12-30T18:00:00Z");
  assert.equal(washed.inLaundry, false);
  assert.equal(washed.wearsSinceWash, 0);
  assert.equal(washed.lastWashedAt, "2026-12-30T18:00:00Z");
  assert.equal(evaluateGarmentCareStatus(washed).status, "ready");
});

test("buildCareSummary aggregates care buckets and excludes sold items", () => {
  const summary = buildCareSummary([
    { id: "1", title: "羊绒大衣", material: "羊绒", wearsSinceWash: 6 },
    { id: "2", title: "牛仔裤", material: "牛仔", wearsSinceWash: 1 },
    { id: "3", title: "亚麻衬衫", material: "亚麻", inLaundry: true },
    { id: "4", title: "已出闲置", sold: true, inLaundry: true }
  ]);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.readyCount, 1);
  assert.equal(summary.needsWashCount, 1);
  assert.equal(summary.inLaundryCount, 1);
  assert.equal(summary.dryCleanCount, 1);
});
