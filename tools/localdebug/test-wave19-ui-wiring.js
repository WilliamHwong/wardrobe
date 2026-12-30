"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Home page wires fabric-compat and silhouette-balance tips cleanly", () => {
  const hJs = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.js"), "utf8");
  const hWxml = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxml"), "utf8");
  const hWxss = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxss"), "utf8");

  assert.match(hJs, /evaluateFabricCompatibility/);
  assert.match(hJs, /evaluateSilhouetteBalance/);
  assert.match(hJs, /fabricCompatTip/);
  assert.match(hJs, /silhouetteTip/);

  assert.match(hWxml, /hero-fabric-tip/);
  assert.match(hWxml, /hero-silhouette-tip/);
  assert.match(hWxss, /\.hero-fabric-tip/);
  assert.match(hWxss, /\.hero-silhouette-tip/);
});
