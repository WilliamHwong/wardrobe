"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  cleanEcommerceTitle,
  extractPriceFromLine,
  inferCategoryFromTitle,
  inferColorsFromTitle,
  inferSeasonsFromTitle,
  inferMaterialFromTitle,
  parseOrderTextToDrafts
} = require("../../miniprogram/utils/order-import");

test("cleanEcommerceTitle removes marketing badges, prices, and bullets", () => {
  const cleaned = cleanEcommerceTitle("1. 【2026新款】官方旗舰店 法式白色桑蚕丝衬衫 包邮 ¥299.5");
  assert.equal(cleaned, "法式白色桑蚕丝衬衫");
  assert.equal(extractPriceFromLine("【限时立减】牛仔外套 389元"), "389");
  assert.equal(extractPriceFromLine("RMB 199.90 白T恤"), "199.9");
});

test("category, color, season, and material inference handle real shopping titles", () => {
  assert.equal(inferCategoryFromTitle("卡其长款风衣").id, "outerwear");
  assert.equal(inferCategoryFromTitle("高腰直筒牛仔裤").id, "bottoms");
  assert.equal(inferCategoryFromTitle("法式碎花连衣裙").id, "dresses");
  assert.deepEqual(inferColorsFromTitle("藏青拼奶白条纹针织衫"), ["白色", "藏青"]);
  assert.deepEqual(inferSeasonsFromTitle("长款鹅绒羽绒服"), ["冬"]);
  assert.equal(inferMaterialFromTitle("100% 羊绒高领毛衣"), "羊绒");
});

test("parseOrderTextToDrafts parses multi-line orders, skips metadata, and deduplicates", () => {
  const raw = [
    "订单号：20261230888",
    "【2026新款】白色真丝衬衫 包邮 ¥329",
    "2. 水洗浅蓝直筒牛仔裤 199元",
    "白色真丝衬衫 ¥329",
    "实付款 ¥528",
    "已有卡其风衣 ¥599"
  ].join("\n");

  const result = parseOrderTextToDrafts(raw, [{ title: "已有卡其风衣" }]);
  assert.equal(result.ok, true);
  assert.equal(result.drafts.length, 2);
  assert.equal(result.skippedCount, 2);
  assert.equal(result.drafts[0].title, "白色真丝衬衫");
  assert.equal(result.drafts[0].purchasePrice, "329");
  assert.equal(result.drafts[0].material, "真丝");
  assert.equal(result.drafts[1].category, "bottoms");
});
