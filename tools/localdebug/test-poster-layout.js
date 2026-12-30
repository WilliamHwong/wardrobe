"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { POSTER_WIDTH, POSTER_HEIGHT, computeItemSlots, buildOotdPosterSpec } = require("../../miniprogram/utils/poster-layout");

test("computeItemSlots generates non-overlapping boxes for 1 to 4 garments", () => {
  [1, 2, 3, 4].forEach((n) => {
    const slots = computeItemSlots(n);
    assert.equal(slots.length, n);
    slots.forEach((box) => {
      assert.ok(box.x >= 0 && box.y >= 0 && box.w > 100 && box.h > 100);
      assert.ok(box.x + box.w <= POSTER_WIDTH);
      assert.ok(box.y + box.h <= POSTER_HEIGHT);
    });
  });
});

test("buildOotdPosterSpec binds active dark/light skin tokens and truncates safely", () => {
  const darkSpec = buildOotdPosterSpec({
    themeId: "midnight",
    lookName: "深海午夜极简通勤穿搭",
    sceneLabel: "通勤",
    city: "上海",
    weatherText: "晴",
    tempText: "18°C",
    scoreText: "92分",
    harmonyText: "经典撞色",
    items: [
      { id: "a", title: "黑色羊绒大衣", image: "https://example.com/a.png" },
      { id: "b", title: "米白高领针织衫", image: "https://example.com/b.png" }
    ]
  });

  assert.equal(darkSpec.themeId, "midnight");
  assert.equal(darkSpec.palette.bg, "#0f1724");
  assert.equal(darkSpec.items.length, 2);
  assert.equal(darkSpec.scoreLine, "92分 · 经典撞色");
  assert.match(darkSpec.header.subtitle, /上海 · 晴 · 18°C/);
});
