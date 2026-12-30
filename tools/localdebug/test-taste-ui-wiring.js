"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Home and Profile wire taste-profile feedback loop and aesthetic summary card", () => {
  const homeJs = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.js"), "utf8");
  const profileJs = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.js"), "utf8");
  const profileWxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxml"), "utf8");
  const profileWxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxss"), "utf8");

  assert.match(homeJs, /require\("\.\.\/\.\.\/utils\/taste-profile"\)/);
  assert.match(homeJs, /recordTasteFeedback\([^)]*"wear_confirm"/);
  assert.match(homeJs, /recordTasteFeedback\([^)]*"slot_replace"/);
  assert.match(profileJs, /summarizeTasteProfile/);
  assert.match(profileWxml, /profile-taste-box/);
  assert.match(profileWxss, /\.profile-taste-box/);
});
