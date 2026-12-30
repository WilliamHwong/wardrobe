"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Profile page wires Wardrobe Wrapped modal, persona card, and clipboard share action", () => {
  const js = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.js"), "utf8");
  const wxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxml"), "utf8");
  const wxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile/index.wxss"), "utf8");

  assert.match(js, /buildWardrobeWrapped/);
  assert.match(js, /onOpenWrappedTap\(/);
  assert.match(js, /onCopyWrappedTap\(/);
  assert.match(wxml, /showWrappedSheet/);
  assert.match(wxml, /wrapped-kpi-grid/);
  assert.match(wxss, /\.wrapped-sheet/);
});
