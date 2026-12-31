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

const restoreTime = "2026-12-31T00:00:00.000Z";
const datedItem = Object.assign({}, liveItem, {
  createdAt: "2026-01-01T00:00:00.000Z",
  lastWornAt: "2026-09-02T00:00:00.000Z"
});
const datedRestore = mergeImportedWardrobeAuto([], exportWardrobeJson([datedItem]), { nowIso: restoreTime });
assert.equal(datedRestore.addedItems[0].createdAt, datedItem.createdAt);
assert.equal(datedRestore.addedItems[0].lastWornAt, datedItem.lastWornAt);
assert.equal(datedRestore.addedItems[0].updatedAt, restoreTime);

const legacyDate = Date.UTC(2026, 0, 1);
for (const date of [legacyDate, String(legacyDate), "2026-01-01T08:00:00+08:00"]) {
  const legacyRestore = mergeImportedWardrobeAuto([], JSON.stringify({ items: [
    { name: "旧备份单品", createdAt: date, lastWornAt: date }
  ] }), { nowIso: restoreTime });
  assert.equal(legacyRestore.addedItems[0].createdAt, new Date(legacyDate).toISOString());
  assert.equal(legacyRestore.addedItems[0].lastWornAt, new Date(legacyDate).toISOString());
}

for (const date of [0, undefined, "invalid", 9e15]) {
  const undated = mergeImportedWardrobeAuto([], JSON.stringify({ items: [
    { name: "无日期旧备份", createdAt: date, lastWornAt: date }
  ] }), { nowIso: restoreTime });
  assert.equal(undated.ok, true);
  assert.equal(undated.addedItems[0].createdAt, restoreTime);
  assert.equal(undated.addedItems[0].lastWornAt, undefined);
}
const csvRestore = mergeImportedWardrobeAuto([], exportWardrobeCsv([datedItem]), { nowIso: restoreTime });
assert.equal(csvRestore.addedItems[0].createdAt, restoreTime);
assert.equal(csvRestore.addedItems[0].lastWornAt, undefined);

console.log("test-wardrobe-backup-merge passed");
