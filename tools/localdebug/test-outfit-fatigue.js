"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { evaluateOutfitFatigue } = require("../../miniprogram/utils/outfit-fatigue");

test("evaluateOutfitFatigue scores varied history highly and flags consecutive repeats/overuse", () => {
  const varied = evaluateOutfitFatigue([
    { topId: "t1", bottomId: "b1" },
    { topId: "t2", bottomId: "b2" },
    { topId: "t3", bottomId: "b3" }
  ]);
  assert.equal(varied.freshnessScore, 100);
  assert.equal(varied.consecutiveDuplicate, false);
  assert.equal(varied.overusedItems.length, 0);

  const tired = evaluateOutfitFatigue(
    [
      { topId: "t1", bottomId: "b1" },
      { topId: "t1", bottomId: "b1" },
      { topId: "t1", bottomId: "b2" }
    ],
    [{ id: "t1", title: "白衬衫" }]
  );
  assert.equal(tired.consecutiveDuplicate, true);
  assert.equal(tired.overusedItems[0].title, "白衬衫");
  assert.equal(tired.overusedItems[0].recentCount, 3);
  assert.ok(tired.freshnessScore < 70);
  assert.match(tired.summaryText, /白衬衫/);
});
