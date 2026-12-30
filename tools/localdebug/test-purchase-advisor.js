"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { evaluatePurchaseCandidate } = require("../../miniprogram/utils/purchase-advisor");

const existingWardrobe = [
  { id: "1", category: "tops", colors: ["白色"], title: "白衬衫" },
  { id: "2", category: "tops", colors: ["白色"], title: "白T恤" },
  { id: "3", category: "bottoms", colors: ["藏青"], title: "藏青西裤" },
  { id: "4", category: "bottoms", colors: ["蓝色"], title: "牛仔裤" },
  { id: "5", category: "outerwear", colors: ["卡其"], title: "卡其风衣" }
];

test("evaluatePurchaseCandidate praises gap-filling versatile garment and computes breakeven wears", () => {
  const res = evaluatePurchaseCandidate(
    { category: "tops", colors: ["米色"], purchasePrice: "180" },
    existingWardrobe,
    { targetCpw: 20 }
  );
  assert.equal(res.similarCount, 0);
  assert.ok(res.compatibleCount >= 3);
  assert.equal(res.breakevenWears, 9);
  assert.ok(res.score >= 82);
  assert.equal(res.verdict, "强烈建议入手");
});

test("evaluatePurchaseCandidate warns against redundant duplicate purchases", () => {
  const dup = evaluatePurchaseCandidate(
    { category: "tops", colors: ["白色"], purchasePrice: "900" },
    existingWardrobe,
    { targetCpw: 20 }
  );
  assert.equal(dup.similarCount, 2);
  assert.equal(dup.breakevenWears, 45);
  assert.ok(dup.score < 62);
  assert.match(dup.summaryText, /已有 2 件同品类同色系单品/);
});
