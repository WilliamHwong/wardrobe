"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Profile-Records and Home wire outfit-fatigue and dress-code UI", () => {
  const rJs = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.js"), "utf8");
  const rWxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.wxml"), "utf8");
  const rWxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.wxss"), "utf8");
  assert.match(rJs, /evaluateOutfitFatigue/);
  assert.match(rWxml, /fatigue-strip/);
  assert.match(rWxss, /\.fatigue-strip/);

  const hJs = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.js"), "utf8");
  const hWxml = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxml"), "utf8");
  const hWxss = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxss"), "utf8");
  assert.match(hJs, /evaluateDressCode/);
  assert.match(hWxml, /hero-dress-code-tip/);
  assert.match(hWxss, /\.hero-dress-code-tip/);
});
