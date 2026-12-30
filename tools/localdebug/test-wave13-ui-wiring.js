"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Profile and Home wire wardrobe-budget ledger and onion-layer temperature banner", () => {
  const pJs = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.js"), "utf8");
  const pWxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxml"), "utf8");
  const pWxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxss"), "utf8");
  assert.match(pJs, /buildBudgetLedger/);
  assert.match(pWxml, /profile-budget-box/);
  assert.match(pWxss, /\.profile-budget-box/);

  const hJs = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.js"), "utf8");
  const hWxml = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxml"), "utf8");
  const hWxss = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxss"), "utf8");
  assert.match(hJs, /buildOnionLayerPlan/);
  assert.match(hWxml, /weather-onion-banner/);
  assert.match(hWxss, /\.weather-onion-banner/);
});
