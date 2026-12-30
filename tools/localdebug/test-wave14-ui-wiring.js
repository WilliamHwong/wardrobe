"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Inspiration and Wardrobe wire community-ranker and purchase-advisor UI", () => {
  const iJs = fs.readFileSync(path.join(root, "miniprogram/pages/inspiration/index.js"), "utf8");
  const iWxml = fs.readFileSync(path.join(root, "miniprogram/pages/inspiration/index.wxml"), "utf8");
  const iWxss = fs.readFileSync(path.join(root, "miniprogram/pages/inspiration/index.wxss"), "utf8");
  assert.match(iJs, /rankCommunityPosts/);
  assert.match(iWxml, /post-taste-tag/);
  assert.match(iWxss, /\.post-taste-tag/);

  const wJs = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.js"), "utf8");
  const wWxml = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxml"), "utf8");
  const wWxss = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxss"), "utf8");
  assert.match(wJs, /evaluatePurchaseCandidate/);
  assert.match(wWxml, /order-preview-advice/);
  assert.match(wWxss, /\.order-preview-advice/);
});
