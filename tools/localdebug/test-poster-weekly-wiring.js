"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");

test("Home page wires OOTD magazine poster Canvas 2D export and preview sheet", () => {
  const homeJs = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.js"), "utf8");
  const homeWxml = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxml"), "utf8");
  const homeWxss = fs.readFileSync(path.join(root, "miniprogram/pages/home/index.wxss"), "utf8");

  assert.match(homeJs, /buildOotdPosterSpec/);
  assert.match(homeJs, /renderOotdPosterToContext/);
  assert.match(homeJs, /onGeneratePosterTap\(/);
  assert.match(homeJs, /onSavePosterTap\(/);
  assert.match(homeWxml, /id="ootdPosterCanvas"/);
  assert.match(homeWxml, /showPosterSheet/);
  assert.match(homeWxss, /\.poster-preview-panel/);
});

test("Profile-records page wires 7-day weekly outfit planner view mode", () => {
  const recJs = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.js"), "utf8");
  const recWxml = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.wxml"), "utf8");
  const recWxss = fs.readFileSync(path.join(root, "miniprogram/pages/profile-records/index.wxss"), "utf8");

  assert.match(recJs, /require\("\.\.\/\.\.\/utils\/weekly-planner"\)/);
  assert.match(recJs, /onRegenerateWeeklyPlan\(/);
  assert.match(recWxml, /data-mode="weekly"/);
  assert.match(recWxml, /weekly-plan-card/);
  assert.match(recWxss, /\.weekly-plan-card/);
});
