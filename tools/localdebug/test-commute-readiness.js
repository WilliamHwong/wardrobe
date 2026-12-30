"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { buildCommuteChecklist } = require("../../miniprogram/utils/commute-readiness");

test("buildCommuteChecklist flags rain + light pants and large temp swing without outer", () => {
  const result = buildCommuteChecklist(
    [
      { category: "top", title: "黑色针织衫", color: "黑色" },
      { category: "bottom", title: "米白色阔腿裤", color: "米白" }
    ],
    { text: "阵雨", temp: 18, lowTemp: 11, highTemp: 23 }
  );
  assert.equal(result.riskLevel, "high");
  assert.equal(result.alerts.length, 2);
  assert.ok(result.alerts[0].includes("浅色下装"));
  assert.ok(result.alerts[1].includes("温差"));
  assert.match(result.tipText, /出门快检/);
});

test("buildCommuteChecklist warns on UV and formal interview prep", () => {
  const result = buildCommuteChecklist(
    [{ category: "top", title: "白衬衫", color: "白色" }],
    { text: "晴", temp: 29, uvIndex: 8 },
    { scene: "interview" }
  );
  assert.equal(result.alerts.length, 2);
  assert.ok(result.alerts.some((a) => a.includes("防晒")));
  assert.ok(result.alerts.some((a) => a.includes("平整")));
});

test("buildCommuteChecklist returns empty cleanly for mild weather", () => {
  const result = buildCommuteChecklist(
    [
      { category: "top", title: "藏蓝衬衫", color: "藏蓝" },
      { category: "outer", title: "卡其风衣", color: "卡其" }
    ],
    { text: "多云", temp: 20, lowTemp: 17, highTemp: 23, uvIndex: 3, windScale: 2 }
  );
  assert.equal(result.riskLevel, "low");
  assert.equal(result.tipText, "");
});
