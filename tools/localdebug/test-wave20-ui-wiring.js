"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Home page wires shoe-bag-matcher and commute-readiness checklist cleanly", () => {
  const hJs = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.js"), "utf8");
  const hWxml = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxml"), "utf8");
  const hWxss = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxss"), "utf8");

  assert.match(hJs, /recommendFootwearAndBag/);
  assert.match(hJs, /buildCommuteChecklist/);
  assert.match(hJs, /accessoryMatchTip/);
  assert.match(hJs, /commuteReadinessTip/);

  assert.match(hWxml, /hero-accessory-tip/);
  assert.match(hWxml, /hero-readiness-tip/);
  assert.match(hWxss, /\.hero-accessory-tip/);
  assert.match(hWxss, /\.hero-readiness-tip/);
});
