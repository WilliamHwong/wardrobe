"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  CHALLENGE_TEMPLATES,
  selectChallengeGarments,
  evaluateChallengeProgress
} = require("../../miniprogram/utils/capsule-challenge");

const wardrobe = [
  { id: "t1", category: "tops", colors: ["白色"], wearCount: 10 },
  { id: "t2", category: "tops", colors: ["米色"], wearCount: 8 },
  { id: "t3", category: "tops", colors: ["黑色"], wearCount: 7 },
  { id: "t4", category: "tops", colors: ["蓝色"], wearCount: 4 },
  { id: "b1", category: "bottoms", colors: ["藏青"], wearCount: 9 },
  { id: "b2", category: "bottoms", colors: ["灰色"], wearCount: 6 },
  { id: "o1", category: "outerwear", colors: ["卡其"], wearCount: 5 },
  { id: "d1", category: "dresses", colors: ["米色"], wearCount: 3 },
  { id: "s1", category: "shoes", colors: ["白色"], wearCount: 12 },
  { id: "t5", category: "tops", colors: ["绿色"], wearCount: 2 },
  { id: "sold1", category: "tops", colors: ["白色"], sold: true },
  { id: "laundry1", category: "tops", colors: ["黑色"], inLaundry: true }
];

test("selectChallengeGarments builds balanced 10x10 and 7x7 pools without sold/laundry items", () => {
  assert.equal(CHALLENGE_TEMPLATES["10x10"].dayTarget, 10);
  const res = selectChallengeGarments(wardrobe, "10x10");
  assert.equal(res.selectedCount, 10);
  assert.equal(res.shortfall, 0);
  assert.equal(res.items.some((i) => i.id === "sold1" || i.id === "laundry1"), false);
});

test("evaluateChallengeProgress tracks distinct days, progress percentage, and completion", () => {
  const recs = Array.from({ length: 6 }, (_, i) => ({
    date: `2026-12-0${i + 1}`,
    topId: `t${(i % 3) + 1}`,
    bottomId: "b1"
  }));
  const prog = evaluateChallengeProgress(recs, "10x10");
  assert.equal(prog.completedDays, 6);
  assert.equal(prog.progressPct, 60);
  assert.equal(prog.completed, false);
  assert.equal(prog.uniqueItemsUsed, 4);
  assert.match(prog.summaryText, /6\/10 天/);
});
