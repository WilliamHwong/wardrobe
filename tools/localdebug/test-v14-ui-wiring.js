"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Profile page wires profile-streak check-in tier and top-worn card", () => {
  const js = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.js"), "utf8");
  const wxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxml"), "utf8");
  const wxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxss"), "utf8");

  assert.match(js, /require\("\.\.\/\.\.\/utils\/profile-streak"\)/);
  assert.match(js, /resolveCheckinTier/);
  assert.match(js, /rankTopWornItems/);
  assert.match(wxml, /profile-streak-card/);
  assert.match(wxml, /topWornItems/);
  assert.match(wxss, /\.profile-streak-card/);
});

test("Wardrobe page wires multi-wardrobe space switcher and add-space action", () => {
  const js = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.js"), "utf8");
  const wxml = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxml"), "utf8");
  const wxss = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxss"), "utf8");

  assert.match(js, /require\("\.\.\/\.\.\/utils\/multi-wardrobe"\)/);
  assert.match(js, /onSpaceTap\(/);
  assert.match(js, /onAddSpaceTap\(/);
  assert.match(wxml, /wardrobeSpaces/);
  assert.match(wxml, /bindtap="onSpaceTap"/);
  assert.match(wxml, /bindtap="onAddSpaceTap"/);
  assert.match(wxss, /\.space-pill-active/);
});
