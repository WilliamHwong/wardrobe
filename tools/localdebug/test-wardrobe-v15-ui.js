"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Wardrobe page wires order-import modal and garment-care laundry switch/badges", () => {
  const js = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.js"), "utf8");
  const wxml = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxml"), "utf8");
  const wxss = fs.readFileSync(path.join(root, "miniprogram/pages/wardrobe/index.wxss"), "utf8");

  assert.match(js, /require\("\.\.\/\.\.\/utils\/order-import"\)/);
  assert.match(js, /require\("\.\.\/\.\.\/utils\/garment-care"\)/);
  assert.match(js, /onOpenOrderImportTap\(/);
  assert.match(js, /onConfirmOrderImportTap\(/);
  assert.match(wxml, /showOrderImportSheet/);
  assert.match(wxml, /wardrobe-care-badge/);
  assert.match(wxml, /data-field="inLaundry"/);
  assert.match(wxss, /\.order-import-sheet/);
  assert.match(wxss, /\.wardrobe-care-badge/);
});
