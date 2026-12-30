"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { detectItemFabrics, evaluateFabricCompatibility } = require("../../miniprogram/utils/fabric-compat");

test("detectItemFabrics recognizes natural, synthetic, and textured fabrics", () => {
  assert.deepEqual(
    detectItemFabrics({ title: "米白羊绒针织开衫", material: "100%羊绒" }).sort(),
    ["knit", "wool"]
  );
  assert.deepEqual(
    detectItemFabrics({ title: "黑色防风冲锋衣", material: "锦纶" }),
    ["shell"]
  );
});

test("evaluateFabricCompatibility warns on cold/dry static layering", () => {
  const result = evaluateFabricCompatibility(
    [
      { title: "驼色羊毛毛衣", material: "羊毛" },
      { title: "黑色摇粒绒外套", material: "涤纶" }
    ],
    { temp: 8, humidity: 35 }
  );
  assert.equal(result.level, "notice");
  assert.ok(result.score < 85);
  assert.ok(result.warnings.some((w) => w.includes("静电")));
  assert.match(result.tipText, /面料贴士/);
});

test("evaluateFabricCompatibility warns on warm/humid stuffiness and silk friction", () => {
  const humid = evaluateFabricCompatibility(
    [
      { title: "米色针织衫", material: "针织" },
      { title: "防风冲锋衣", material: "尼龙" }
    ],
    { temp: 25, humidity: 82 }
  );
  assert.ok(humid.warnings.some((w) => w.includes("闷热")));

  const friction = evaluateFabricCompatibility(
    [
      { title: "香槟色真丝衬衫", material: "桑蚕丝" },
      { title: "复古水洗牛仔外套", material: "牛仔" }
    ],
    { temp: 20, humidity: 50 }
  );
  assert.ok(friction.warnings.some((w) => w.includes("勾丝")));
});

test("evaluateFabricCompatibility praises breathable cotton-linen combos", () => {
  const ok = evaluateFabricCompatibility(
    [
      { title: "白色纯棉T恤", material: "纯棉" },
      { title: "卡其亚麻长裤", material: "亚麻" }
    ],
    { temp: 24, humidity: 55 }
  );
  assert.equal(ok.level, "great");
  assert.equal(ok.warnings.length, 0);
  assert.match(ok.tipText, /透气/);
});
