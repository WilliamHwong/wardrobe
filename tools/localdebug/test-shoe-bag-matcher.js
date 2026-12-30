"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { recommendFootwearAndBag } = require("../../miniprogram/utils/shoe-bag-matcher");

test("recommendFootwearAndBag picks waterproof shoes in rain and echoes outfit color", () => {
  const outfit = [
    { id: "t1", category: "top", title: "米白衬衫", color: "米白" },
    { id: "b1", category: "bottom", title: "黑色直筒西装裤", color: "黑色" }
  ];
  const wardrobe = [
    ...outfit,
    { id: "s1", category: "shoes", title: "米白翻毛帆布鞋", color: "米白" },
    { id: "s2", category: "shoes", title: "黑色牛皮乐福鞋", color: "黑色" },
    { id: "g1", category: "accessory", title: "黑色皮质托特包", color: "黑色" },
    { id: "g2", category: "accessory", title: "绿色帆布包", color: "绿色" }
  ];

  const result = recommendFootwearAndBag(outfit, wardrobe, {
    scene: "commute",
    weather: { text: "小雨" }
  });
  assert.equal(result.recommendedShoe.id, "s2");
  assert.equal(result.recommendedBag.id, "g1");
  assert.ok(result.score >= 85);
  assert.match(result.tipText, /黑色牛皮乐福鞋/);
  assert.match(result.tipText, /黑色皮质托特包/);
});

test("recommendFootwearAndBag skips sold or washing accessories safely", () => {
  const outfit = [{ id: "t1", category: "top", title: "白色T恤", color: "白色" }];
  const wardrobe = [
    { id: "s1", category: "shoes", title: "白色板鞋", color: "白色", laundryStatus: "washing" },
    { id: "g1", category: "bag", title: "棕色托特包", color: "棕色", sold: true }
  ];
  const result = recommendFootwearAndBag(outfit, wardrobe, { scene: "casual" });
  assert.equal(result.recommendedShoe, null);
  assert.equal(result.recommendedBag, null);
  assert.equal(result.tipText, "");
});
