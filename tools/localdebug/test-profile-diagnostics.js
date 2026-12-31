"use strict";

const assert = require("node:assert/strict");
const { getTheme } = require("../../miniprogram/themes/index");
const { buildProfileDiagnostics, formatBytesKb } = require("../../miniprogram/utils/profile-diagnostics");

assert.equal(formatBytesKb(512), "512 B");
assert.equal(formatBytesKb(2048), "2.0 KB");

const report = buildProfileDiagnostics({
  cloudReady: true,
  isLoggedIn: true,
  theme: getTheme("obsidian"),
  storageUsage: { totalBytes: 12288, limitBytes: 8 * 1024 * 1024, ratio: 0.0015 },
  wardrobeItems: [
    { id: "1", category: "tops", wearCount: 6, price: 200 },
    { id: "2", category: "bottoms", wearCount: 0, price: 300 }
  ],
  outfitRecords: [{ id: "r1" }, { id: "r2" }]
});

assert.equal(report.summaryBadge, "运行正常");
assert.equal(report.rows.length, 6);
assert.ok(report.rows.every((r) => r.ok === true));
assert.ok(report.rows[2].value.includes("极简暗夜"));
assert.ok(report.rows[3].value.includes("12.0 KB"));

const now = Date.now();
const historyReport = buildProfileDiagnostics({
  wardrobeItems: [
    { id: "old", wearCount: 5, lastWornAt: new Date(now - 120 * 86400000).toISOString() },
    { id: "recent", wearCount: 2, lastWornAt: new Date(now - 5 * 86400000).toISOString() }
  ]
});
assert.equal(historyReport.rows.find((row) => row.label === "衣橱单品健康度").value, "共 2 件 · 闲置 1 件 · 未穿 0 件");

console.log("test-profile-diagnostics passed");
