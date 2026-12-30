"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Wardrobe and Travel pages wire seasonal-rotation and travel-capsule UI", () => {
  const wJs = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.js"), "utf8");
  const wWxml = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxml"), "utf8");
  const wWxss = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxss"), "utf8");
  assert.match(wJs, /buildSeasonalRotationPlan/);
  assert.match(wWxml, /rotation-card/);
  assert.match(wWxss, /\.rotation-card/);

  const tJs = fs.readFileSync(path.join(root, "miniprogram/pages/travel/index.js"), "utf8");
  const tWxml = fs.readFileSync(path.join(root, "miniprogram/pages/travel/index.wxml"), "utf8");
  const tWxss = fs.readFileSync(path.join(root, "miniprogram/pages/travel/index.wxss"), "utf8");
  assert.match(tJs, /buildTravelCapsule/);
  assert.match(tWxml, /travel-capsule-banner/);
  assert.match(tWxss, /\.travel-capsule-banner/);
});
