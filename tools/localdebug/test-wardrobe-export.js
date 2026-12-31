"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  EXPORT_SCHEMA_VERSION,
  sanitizeGarmentForExport,
  exportWardrobeJson,
  exportWardrobeCsv,
  parseWardrobeJsonBackup
} = require("../../miniprogram/utils/wardrobe-export");

test("exportWardrobeJson strips internal private fields and round-trips cleanly", () => {
  const raw = [
    {
      id: "g1",
      name: "薄荷系西装",
      category: "outer",
      colors: ["薄荷绿"],
      seasons: ["春", "秋"],
      price: 500,
      wearCount: 5,
      _openid: "secret-openid-must-not-export",
      aiTaskClaim: "internal-lock"
    }
  ];
  const json = exportWardrobeJson(raw, { exportedAt: "2026-12-25T00:00:00Z" });
  assert.doesNotMatch(json, /secret-openid/);
  assert.doesNotMatch(json, /internal-lock/);

  const parsed = parseWardrobeJsonBackup(json);
  assert.equal(parsed.schemaVersion, EXPORT_SCHEMA_VERSION);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].cpw, 100);
  assert.equal(sanitizeGarmentForExport(null), null);
});

test("exportWardrobeCsv emits UTF-8 BOM and RFC-4180 escaped cells", () => {
  const csv = exportWardrobeCsv([
    { id: "g2", name: '法式, "温柔" 衬衫', category: "top", price: 199, wearCount: 2 }
  ]);
  assert.ok(csv.startsWith("\uFEFFid,name,category"));
  assert.match(csv, /"法式, ""温柔"" 衬衫"/);
  assert.throws(() => parseWardrobeJsonBackup("not-json"), /WARDROBE_BACKUP_INVALID_JSON/);
  assert.throws(() => parseWardrobeJsonBackup("{}"), /WARDROBE_BACKUP_INVALID_SCHEMA/);
});

test("backup export uses current wardrobe fields before stale backup aliases", () => {
  const item = {
    title: "编辑后的单品",
    name: "恢复时的旧名称",
    purchasePrice: "299.50",
    price: 199,
    season: ["夏"],
    seasons: ["冬"],
    wearCount: 5
  };
  const exported = sanitizeGarmentForExport(item);
  assert.equal(exported.name, "编辑后的单品");
  assert.equal(exported.price, 299.5);
  assert.equal(exported.cpw, 59.9);
  assert.deepEqual(exported.seasons, ["夏"]);
  assert.notEqual(exported.seasons, item.season);

  const cleared = sanitizeGarmentForExport(Object.assign({}, item, { purchasePrice: "", season: [] }));
  assert.equal(cleared.price, 0);
  assert.deepEqual(cleared.seasons, []);
});

test("JSON backups preserve page ISO dates and legacy numeric dates as timestamps", () => {
  const timestamp = Date.UTC(2026, 8, 2);
  for (const value of [timestamp, String(timestamp), new Date(timestamp).toISOString(), "2026-09-02T08:00:00+08:00"]) {
    const json = exportWardrobeJson([{ title: "历史衣物", createdAt: value, lastWornAt: value }]);
    const garment = JSON.parse(json).items[0];
    assert.equal(garment.createdAt, timestamp);
    assert.equal(garment.lastWornAt, timestamp);
    assert.equal(parseWardrobeJsonBackup(json).items[0].lastWornAt, timestamp);
  }
});

test("missing, invalid and out-of-range backup dates use the existing zero sentinel", () => {
  for (const value of [undefined, null, "", "invalid", Infinity, 9e15]) {
    const garment = sanitizeGarmentForExport({ title: "无日期衣物", createdAt: value, lastWornAt: value });
    assert.equal(garment.createdAt, 0);
    assert.equal(garment.lastWornAt, 0);
  }
});
