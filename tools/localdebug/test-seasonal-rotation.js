"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  inferCurrentSeason,
  getStorageCareAdvice,
  buildSeasonalRotationPlan
} = require("../../miniprogram/utils/seasonal-rotation");

test("inferCurrentSeason maps calendar months accurately", () => {
  assert.equal(inferCurrentSeason(4), "春");
  assert.equal(inferCurrentSeason(7), "夏");
  assert.equal(inferCurrentSeason(10), "秋");
  assert.equal(inferCurrentSeason(12), "冬");
});

test("buildSeasonalRotationPlan buckets active, pack-away, and upcoming items with fabric tips", () => {
  const plan = buildSeasonalRotationPlan(
    [
      { id: "1", title: "白色鹅绒羽绒服", season: ["冬"], material: "鹅绒" },
      { id: "2", title: "法式真丝连衣裙", season: ["夏"], material: "桑蚕丝" },
      { id: "3", title: "卡其风衣", season: ["春"], material: "纯棉" },
      { id: "4", title: "已售旧衣", season: ["夏"], sold: true }
    ],
    { season: "冬" }
  );

  assert.equal(plan.currentSeason, "冬");
  assert.equal(plan.activeCount, 1);
  assert.equal(plan.packAwayCount, 1);
  assert.equal(plan.bringOutCount, 1);
  assert.match(plan.packAwayItems[0].storageTip, /真丝/);
  assert.match(getStorageCareAdvice({ title: "鹅绒羽绒服" }), /真空压缩/);
  assert.match(getStorageCareAdvice({ material: "羊绒" }), /防虫/);
});
