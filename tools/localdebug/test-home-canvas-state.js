"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  MIN_SLOT_SCALE,
  MAX_SLOT_SCALE,
  clampSlotTransform,
  bringSlotToFront,
  computePresetSlotPositions
} = require("../../miniprogram/utils/home-canvas-state");

test("clampSlotTransform bounds out-of-range coordinates and pinch scales", () => {
  const clamped = clampSlotTransform({ id: "top", x: -999, y: 9999, scale: 8, width: 200, height: 200 }, { width: 600, height: 800 });
  assert.equal(clamped.scale, MAX_SLOT_SCALE);
  assert.equal(clamped.x, -70);
  assert.equal(clamped.y, 730);

  const tiny = clampSlotTransform({ id: "top", x: 10, y: 10, scale: 0.1 });
  assert.equal(tiny.scale, MIN_SLOT_SCALE);
});

test("bringSlotToFront elevates selected slot above siblings and preset positions scale by count", () => {
  const reordered = bringSlotToFront([{ id: "a", zIndex: 2 }, { id: "b", zIndex: 5 }], "a");
  assert.equal(reordered[0].zIndex, 6);
  assert.equal(reordered[1].zIndex, 5);

  assert.equal(computePresetSlotPositions(0).length, 0);
  assert.equal(computePresetSlotPositions(3).length, 3);
  assert.equal(computePresetSlotPositions(9).length, 5);
});
