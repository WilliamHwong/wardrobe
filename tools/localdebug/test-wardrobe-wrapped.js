"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  classifyStylePersona,
  buildWardrobeWrapped
} = require("../../miniprogram/utils/wardrobe-wrapped");

test("classifyStylePersona assigns distinct personas for actuary, circular, minimalist, and curator", () => {
  assert.equal(classifyStylePersona({ avgCpw: 18, totalRecords: 12 }).id, "actuary");
  assert.equal(classifyStylePersona({ recoveredAmount: 800 }).id, "circular");
  assert.equal(classifyStylePersona({ topColors: ["白色", "米色", "黑色"] }).id, "minimalist");
  assert.equal(classifyStylePersona({ totalRecords: 25 }).id, "curator");
});

test("buildWardrobeWrapped aggregates MVP garment, best-value champion, and share copy", () => {
  const wrapped = buildWardrobeWrapped({
    wardrobeItems: [
      { id: "1", title: "白衬衫", purchasePrice: "200", wearCount: 20 },
      { id: "2", title: "羊绒大衣", purchasePrice: "1500", wearCount: 5 },
      { id: "3", title: "闲置包", purchasePrice: "800", sold: true, transferPriceText: "¥600", wearCount: 2 }
    ],
    outfitRecords: Array.from({ length: 12 }, (_, i) => ({ id: `r-${i}` })),
    tasteProfile: { totalEvents: 8, colorWeights: { 白色: 12, 米色: 9 } }
  });

  assert.equal(wrapped.itemCount, 2);
  assert.equal(wrapped.totalRecords, 12);
  assert.equal(wrapped.mvpItem.title, "白衬衫");
  assert.equal(wrapped.bestValueItem.title, "白衬衫");
  assert.equal(wrapped.bestValueItem.cpw, 10);
  assert.match(wrapped.shareText, /白衬衫/);
  assert.match(wrapped.shareText, /风格人格/);
});
