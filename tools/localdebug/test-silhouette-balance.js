"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { inferItemSilhouette, evaluateSilhouetteBalance } = require("../../miniprogram/utils/silhouette-balance");

test("inferItemSilhouette detects volume, length, and slot accurately", () => {
  const top = inferItemSilhouette({ category: "top", title: "短款修身针织上衣" });
  assert.equal(top.slot, "top");
  assert.equal(top.volume, "fitted");
  assert.equal(top.length, "cropped");

  const bottom = inferItemSilhouette({ category: "bottom", title: "高腰拖地阔腿牛仔裤" });
  assert.equal(bottom.slot, "bottom");
  assert.equal(bottom.volume, "oversized");
  assert.equal(bottom.length, "long");
});

test("evaluateSilhouetteBalance rewards cropped-top + long-bottom and loose-tight contrast", () => {
  const elongated = evaluateSilhouetteBalance([
    { category: "top", title: "短款小香风上衣" },
    { category: "bottom", title: "高腰长款阔腿西装裤" }
  ]);
  assert.equal(elongated.balance, "elongated");
  assert.ok(elongated.score >= 95);

  const contrasted = evaluateSilhouetteBalance([
    { category: "top", title: "宽松落肩卫衣" },
    { category: "bottom", title: "黑色修身小脚裤" }
  ]);
  assert.equal(contrasted.balance, "contrasted");
  assert.ok(contrasted.score >= 90);
});

test("evaluateSilhouetteBalance flags all-oversized and all-fitted outfits with tips", () => {
  const bulky = evaluateSilhouetteBalance([
    { category: "top", title: "廓形宽松毛衣" },
    { category: "bottom", title: "宽松工装阔腿裤" }
  ]);
  assert.equal(bulky.balance, "bulky");
  assert.ok(bulky.score < 75);
  assert.ok(bulky.suggestions.length >= 1);
  assert.match(bulky.tipText, /腰线/);

  const tight = evaluateSilhouetteBalance([
    { category: "top", title: "修身打底衫" },
    { category: "bottom", title: "紧身铅笔牛仔裤" }
  ]);
  assert.equal(tight.balance, "tight");
  assert.match(tight.tipText, /外套/);
});
