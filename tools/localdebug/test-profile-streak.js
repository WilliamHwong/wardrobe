"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  resolveCheckinTier,
  rankTopWornItems,
  summarizeScenePreferences
} = require("../../miniprogram/utils/profile-streak");

test("resolveCheckinTier computes progression tiers cleanly", () => {
  assert.equal(resolveCheckinTier(0).id, "starter");
  assert.equal(resolveCheckinTier(0).remainingToNext, 5);
  assert.equal(resolveCheckinTier(7).id, "stylist");
  assert.equal(resolveCheckinTier(20).id, "curator");
  assert.equal(resolveCheckinTier(42).id, "icon");
  assert.equal(resolveCheckinTier(42).remainingToNext, 0);
});

test("rankTopWornItems and summarizeScenePreferences rank accurately", () => {
  const top = rankTopWornItems([
    { id: "1", title: "白衬衫", wearCount: 12 },
    { id: "2", title: "新买外套", wearCount: 0 },
    { id: "3", title: "乐福鞋", wearCount: 18 },
    { id: "4", title: "牛仔裤", wearCount: 8 }
  ], 2);
  assert.deepEqual(top.map((i) => i.id), ["3", "1"]);

  const scenes = summarizeScenePreferences([
    { sceneId: "commute" },
    { sceneId: "date" },
    { sceneId: "commute" }
  ]);
  assert.equal(scenes.favoriteScene, "commute");
  assert.equal(scenes.breakdown[0].count, 2);
});
