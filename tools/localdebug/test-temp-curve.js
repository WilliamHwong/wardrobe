"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  parseTempNumber,
  computeTempSwingIndex,
  buildOnionLayerPlan
} = require("../../miniprogram/utils/temp-curve");

test("computeTempSwingIndex identifies mild, large, and extreme temperature swings", () => {
  assert.equal(parseTempNumber("12℃"), 12);
  assert.equal(computeTempSwingIndex("16℃", "21℃").level, "mild");
  assert.equal(computeTempSwingIndex("9℃", "19℃").level, "large");
  assert.equal(computeTempSwingIndex("5℃", "20℃").level, "extreme");
  assert.equal(computeTempSwingIndex("--", "--").valid, false);
});

test("buildOnionLayerPlan generates onion-layer banner for large swings and hides for mild days", () => {
  const large = buildOnionLayerPlan({ lowest: "8℃", highest: "20℃" }, "适中");
  assert.equal(large.showBanner, true);
  assert.equal(large.swing, 12);
  assert.match(large.bannerText, /早晚温差 12℃/);
  assert.equal(large.layers.length, 2);

  const mild = buildOnionLayerPlan({ lowest: "20℃", highest: "24℃" }, "怕热");
  assert.equal(mild.showBanner, false);
  assert.equal(mild.bannerText, "");
});
