"use strict";

const assert = require("node:assert/strict");
const { exportWardrobeJson, exportWardrobeCsv } = require("../../miniprogram/utils/wardrobe-export");
const { mergeImportedWardrobeBackup, mergeImportedWardrobeAuto } = require("../../miniprogram/utils/wardrobe-backup-merge");

const existing = [
  { id: "item-1", title: "白色衬衫", category: "tops", purchasePrice: 299, wearCount: 5 }
];

const exported = exportWardrobeJson([
  { id: "item-1", title: "白色衬衫", category: "tops", price: 299, wearCount: 5 },
  { id: "item-2", title: "藏青西装裤", category: "bottoms", price: 399, wearCount: 3, colors: ["藏青"], seasons: ["春", "秋"] },
  { id: "item-dup", title: " 白色衬衫 ", category: "tops", price: 199, wearCount: 1 }
]);

const res = mergeImportedWardrobeBackup(existing, exported, { nowIso: "2026-12-26T00:00:00Z", idPrefix: "test-r" });
assert.equal(res.ok, true);
assert.equal(res.addedCount, 1);
assert.equal(res.skippedCount, 2);
assert.equal(res.mergedItems.length, 2);
assert.equal(res.mergedItems[1].title, "藏青西装裤");
assert.equal(res.mergedItems[1].restoredFromBackup, true);

const bad = mergeImportedWardrobeBackup(existing, "{not valid json");
assert.equal(bad.ok, false);
assert.equal(bad.mergedItems.length, 1);

// Use the same field names as wardrobe/index.js buildItemFromForm, rather than backup aliases.
const liveItem = {
  id: "live-item",
  title: "真实衣橱单品",
  category: "tops",
  purchasePrice: "299.50",
  season: ["春", "秋"],
  wearCount: 5
};
for (const exporter of [exportWardrobeJson, exportWardrobeCsv]) {
  const restored = mergeImportedWardrobeAuto([], exporter([liveItem]));
  assert.equal(restored.ok, true);
  assert.equal(restored.addedCount, 1);
  assert.equal(restored.addedItems[0].purchasePrice, 299.5);
  assert.deepEqual(restored.addedItems[0].season, ["春", "秋"]);
}

console.log("test-wardrobe-backup-merge passed");
