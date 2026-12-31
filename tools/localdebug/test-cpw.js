"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  calculateCpw,
  classifyGarmentValue,
  isIdleGarment,
  rankBestValueItems,
  diagnoseWardrobe
} = require("../../miniprogram/utils/cpw");

test("calculateCpw computes accurate rounded cost per wear", () => {
  assert.equal(calculateCpw(300, 10), 30);
  assert.equal(calculateCpw(299, 3), 99.7);
  assert.equal(calculateCpw(200, 0), 200);
  assert.equal(calculateCpw(0, 5), null);
  assert.equal(calculateCpw(null, 5), null);
});

test("classifyGarmentValue and isIdleGarment classify lifecycle accurately", () => {
  assert.equal(classifyGarmentValue({ price: 240, wearCount: 12 }), "signature");
  assert.equal(classifyGarmentValue({ price: 250, wearCount: 5 }), "high-value");
  assert.equal(classifyGarmentValue({ price: 250, wearCount: 0 }), "unworn");
  assert.equal(classifyGarmentValue({ price: 500, wearCount: 2 }), "regular");

  const now = Date.UTC(2026, 11, 25);
  const old = now - 100 * 24 * 60 * 60 * 1000;
  const recent = now - 10 * 24 * 60 * 60 * 1000;
  assert.equal(isIdleGarment({ lastWornAt: old, wearCount: 2 }, now), true);
  assert.equal(isIdleGarment({ lastWornAt: recent, wearCount: 2 }, now), false);
  assert.equal(isIdleGarment({ lastWornAt: old, status: "sold" }, now), false);
});

test("diagnoseWardrobe summarizes active wardrobe and ranks best value", () => {
  const now = Date.UTC(2026, 11, 25);
  const items = [
    { id: "1", name: "白衬衫", category: "top", price: 200, wearCount: 20, lastWornAt: now - 5 * 86400000 },
    { id: "2", name: "羊毛大衣", category: "outer", price: 1200, wearCount: 4, lastWornAt: now - 120 * 86400000 },
    { id: "3", name: "牛仔裤", category: "bottom", price: 300, wearCount: 0, createdAt: now - 10 * 86400000 },
    { id: "4", name: "已售外套", category: "outer", price: 900, wearCount: 1, status: "sold" }
  ];
  const diag = diagnoseWardrobe(items, { nowMs: now });
  assert.equal(diag.totalCount, 3);
  assert.equal(diag.totalValue, 1700);
  assert.equal(diag.totalWears, 24);
  assert.equal(diag.unwornCount, 1);
  assert.equal(diag.idleCount, 1);
  assert.equal(diag.bestValue[0].id, "1");
  assert.equal(diag.bestValue[0].cpw, 10);
  assert.equal(rankBestValueItems(items, 2).length, 2);
});

test("idle detection accepts page ISO dates and numeric timestamps at the 90-day boundary", () => {
  const now = Date.UTC(2026, 11, 31);
  const cutoff = now - 90 * 86400000;
  for (const encode of [String, (value) => value, (value) => new Date(value).toISOString()]) {
    assert.equal(isIdleGarment({ lastWornAt: encode(cutoff - 1), wearCount: 5 }, now), true);
    assert.equal(isIdleGarment({ lastWornAt: encode(cutoff), wearCount: 5 }, now), true);
    assert.equal(isIdleGarment({ lastWornAt: encode(cutoff + 1), wearCount: 5 }, now), false);
  }
  assert.equal(isIdleGarment({ createdAt: new Date(cutoff).toISOString(), wearCount: 5 }, now), true);
  assert.equal(isIdleGarment({ lastWornAt: "2026-10-02T08:00:00+08:00", wearCount: 5 }, now), true);
  for (const status of ["sold", "archived"]) {
    assert.equal(isIdleGarment({ lastWornAt: new Date(cutoff).toISOString(), wearCount: 5, status }, now), false);
  }
});

test("invalid or missing dates retain wear-count fallback without counting valid recent dates as idle", () => {
  const now = Date.UTC(2026, 11, 31);
  for (const lastWornAt of [undefined, null, "", 0, "invalid", Infinity]) {
    assert.equal(isIdleGarment({ lastWornAt, wearCount: 0 }, now), true);
    assert.equal(isIdleGarment({ lastWornAt, wearCount: 5 }, now), false);
  }
  assert.equal(isIdleGarment({ createdAt: new Date(now - 86400000).toISOString(), wearCount: 0 }, now), false);
});
