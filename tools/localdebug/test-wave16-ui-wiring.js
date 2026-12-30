"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Wardrobe and Profile-Records wire color-matrix and 10x10 capsule-challenge UI", () => {
  const wJs = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.js"), "utf8");
  const wWxml = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxml"), "utf8");
  assert.match(wJs, /analyzeWardrobeColorMatrix/);
  assert.match(wWxml, /color-matrix-card/);

  const rJs = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.js"), "utf8");
  const rWxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.wxml"), "utf8");
  const rWxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.wxss"), "utf8");
  assert.match(rJs, /evaluateChallengeProgress/);
  assert.match(rWxml, /challenge-banner/);
  assert.match(rWxss, /\.challenge-bar-fill/);
});
