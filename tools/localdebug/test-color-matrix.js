"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { classifyColorRole, analyzeWardrobeColorMatrix } = require("../../miniprogram/utils/color-matrix");

test("classifyColorRole distinguishes base, midtone, and accent colors", () => {
  assert.equal(classifyColorRole("象牙白"), "base");
  assert.equal(classifyColorRole("卡其"), "midtone");
  assert.equal(classifyColorRole("酒红"), "accent");
});

test("analyzeWardrobeColorMatrix scores 60/30/10 balanced wardrobe highly and warns on skewed palette", () => {
  const balanced = [
    { colors: ["白色"] }, { colors: ["黑色"] }, { colors: ["灰色"] },
    { colors: ["米色"] }, { colors: ["白色"] }, { colors: ["黑色"] },
    { colors: ["卡其"] }, { colors: ["藏青"] }, { colors: ["牛仔蓝"] },
    { colors: ["酒红"] }
  ];
  const res = analyzeWardrobeColorMatrix(balanced);
  assert.equal(res.basePct, 60);
  assert.equal(res.midtonePct, 30);
  assert.equal(res.accentPct, 10);
  assert.equal(res.balanceScore, 100);
  assert.match(res.advice, /60\/30\/10/);

  const loud = [{ colors: ["亮红"] }, { colors: ["荧光绿"] }, { colors: ["正黄"] }, { colors: ["白色"] }];
  const skewed = analyzeWardrobeColorMatrix(loud);
  assert.ok(skewed.balanceScore < 65);
  assert.match(skewed.advice, /基础中性色偏少/);
});
