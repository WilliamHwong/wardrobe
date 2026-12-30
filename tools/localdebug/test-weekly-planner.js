"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  classifyTempBand,
  buildWeeklyPlan,
  swapDayOutfit,
  summarizeWeeklyPlan
} = require("../../miniprogram/utils/weekly-planner");

const sampleWardrobe = [
  { id: "t1", title: "白衬衫", category: "tops", seasons: ["春", "秋"], wearCount: 2 },
  { id: "t2", title: "条纹针织", category: "tops", seasons: ["秋", "冬"], wearCount: 1 },
  { id: "t3", title: "亚麻短袖", category: "tops", seasons: ["夏"], wearCount: 0 },
  { id: "t4", title: "清洗中的T恤", category: "tops", inLaundry: true },
  { id: "b1", title: "直筒牛仔裤", category: "bottoms", seasons: ["四季"], wearCount: 3 },
  { id: "b2", title: "卡其西裤", category: "bottoms", seasons: ["春", "秋"], wearCount: 1 },
  { id: "o1", title: "羊绒大衣", category: "outerwear", seasons: ["冬"], wearCount: 2 },
  { id: "o2", title: "卡其风衣", category: "outerwear", seasons: ["春", "秋"], wearCount: 1 },
  { id: "d1", title: "法式连衣裙", category: "dresses", seasons: ["夏"], wearCount: 0 },
  { id: "s1", title: "小白鞋", category: "shoes", seasons: ["四季"], wearCount: 4 }
];

test("classifyTempBand categorizes temperatures accurately", () => {
  assert.equal(classifyTempBand(30), "hot");
  assert.equal(classifyTempBand(22), "warm");
  assert.equal(classifyTempBand(15), "cool");
  assert.equal(classifyTempBand(4), "cold");
});

test("buildWeeklyPlan assigns 7 days, adds outerwear on cool/cold days, and skips laundry", () => {
  const forecast = [
    { tempC: 8, weather: "晴" },
    { tempC: 15, weather: "多云" },
    { tempC: 28, weather: "晴" },
    { tempC: 21, weather: "阴" },
    { tempC: 12, weather: "小雨" },
    { tempC: 27, weather: "晴" },
    { tempC: 19, weather: "晴" }
  ];
  const plan = buildWeeklyPlan(sampleWardrobe, forecast);
  assert.equal(plan.days.length, 7);
  assert.equal(plan.filledDays, 7);
  assert.equal(plan.coveragePct, 100);

  // Cold & cool days include outerwear; hot day omits outerwear and never uses laundry item t4.
  assert.ok(plan.days[0].outerwear);
  assert.ok(plan.days[1].outerwear);
  assert.equal(plan.days[2].outerwear, null);
  plan.days.forEach((day) => {
    const ids = [day.top, day.bottom, day.outerwear, day.dress, day.shoes].filter(Boolean).map((x) => x.id);
    assert.equal(ids.includes("t4"), false);
  });
  assert.match(summarizeWeeklyPlan(plan), /7\/7 天/);
});

test("swapDayOutfit replaces slots immutably and handles dress vs top/bottom exclusivity", () => {
  const plan = buildWeeklyPlan(sampleWardrobe, [{ tempC: 20 }, { tempC: 20 }], { days: 2 });
  const swapped = swapDayOutfit(plan, 0, "dress", sampleWardrobe[8]);
  assert.equal(swapped.days[0].dress.id, "d1");
  assert.equal(swapped.days[0].top, null);
  assert.equal(swapped.days[0].bottom, null);
  // Original plan untouched
  assert.equal(plan.days[0].dress, null);
});
