"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { exportWardrobeCsv } = require("../../miniprogram/utils/wardrobe-export");
const { parseCsvRows, parseWardrobeCsvBackup } = require("../../miniprogram/utils/wardrobe-csv");
const {
  mergeImportedWardrobeCsv,
  mergeImportedWardrobeAuto
} = require("../../miniprogram/utils/wardrobe-backup-merge");

test("exportWardrobeCsv round-trips cleanly through parseWardrobeCsvBackup including quoted commas", () => {
  const csv = exportWardrobeCsv([
    {
      id: "g-1",
      name: "羊绒大衣, 奶油白",
      category: "outerwear",
      subCategory: "大衣",
      brand: "Atelier",
      colors: ["米白", "燕麦"],
      seasons: ["秋", "冬"],
      material: "羊绒",
      price: 1299,
      wearCount: 8,
      status: "active"
    }
  ]);

  const rows = parseCsvRows(csv);
  assert.equal(rows.length, 2);
  const parsed = parseWardrobeCsvBackup(csv);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].name, "羊绒大衣, 奶油白");
  assert.equal(parsed.items[0].category, "outerwear");
  assert.deepEqual(parsed.items[0].colors, ["米白", "燕麦"]);
  assert.equal(parsed.items[0].price, 1299);
});

test("parseWardrobeCsvBackup supports Chinese headers and auto-merge deduplicates", () => {
  const cnCsv = "\uFEFF名称,品类,颜色,季节,价格\r\n法式衬衫,上装,白色/米色,春/秋,299\r\n黑色西装裤,下装,黑色,四季,399";
  const existing = [{ id: "e1", title: "法式衬衫", category: "tops" }];
  const merged = mergeImportedWardrobeAuto(existing, cnCsv, { nowIso: "2026-12-27T00:00:00Z", idPrefix: "csv" });

  assert.equal(merged.ok, true);
  assert.equal(merged.format, "csv");
  assert.equal(merged.addedCount, 1);
  assert.equal(merged.skippedCount, 1);
  assert.equal(merged.addedItems.length, 1);
  assert.equal(merged.addedItems[0].title, "黑色西装裤");
  assert.equal(merged.addedItems[0].category, "bottoms");

  const bad = mergeImportedWardrobeCsv(existing, "only-one-line");
  assert.equal(bad.ok, false);
});
