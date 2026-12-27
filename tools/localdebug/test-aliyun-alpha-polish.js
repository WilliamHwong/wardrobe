"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  centerAndPadRgba,
  keyOutBorderBackground
} = require("../../cloudfunctions/aiGateway/providers/aliyun-alpha");

test("keyOutBorderBackground feathers and despills bright halo pixels on garment edge", () => {
  const width = 24;
  const height = 24;
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const inside = x >= 6 && x < 18 && y >= 6 && y < 18;
      if (inside) {
        rgba[idx] = 20;
        rgba[idx + 1] = 35;
        rgba[idx + 2] = 65;
        rgba[idx + 3] = 255;
      } else {
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = 255;
      }
    }
  }
  // Halo pixel on border at distance ~38 from white (within [28, 28*1.65=46.2])
  const haloIdx = (10 * width + 6) * 4;
  rgba[haloIdx] = 233;
  rgba[haloIdx + 1] = 233;
  rgba[haloIdx + 2] = 233;
  rgba[haloIdx + 3] = 255;

  const res = keyOutBorderBackground(rgba, width, height, 28, { despill: true });
  assert.ok(res.data[haloIdx + 3] > 0 && res.data[haloIdx + 3] < 255, "fringe alpha should be softly feathered");
  assert.ok(res.data[haloIdx] < 233, "despill should pull white halo tint down");
  // Interior remains opaque
  assert.equal(res.data[(12 * width + 12) * 4 + 3], 255);
});

test("centerAndPadRgba crops off-center garment and centers it with uniform padding", () => {
  const width = 40;
  const height = 40;
  const rgba = Buffer.alloc(width * height * 4);
  // Small 10x10 garment tucked in top-left corner (2..11)
  for (let y = 2; y < 12; y += 1) {
    for (let x = 2; x < 12; x += 1) {
      const idx = (y * width + x) * 4;
      rgba[idx] = 80;
      rgba[idx + 1] = 110;
      rgba[idx + 2] = 150;
      rgba[idx + 3] = 255;
    }
  }

  const res = centerAndPadRgba(rgba, width, height, 0.1);
  assert.equal(res.width, width);
  assert.equal(res.height, height);
  assert.ok(res.bbox);
  assert.equal(res.data[(20 * width + 20) * 4 + 3], 255, "canvas center should now be opaque");
  assert.equal(res.data[3], 0, "top-left corner should be transparent");
  assert.ok(Math.abs(res.bbox.left - (width - res.bbox.right)) <= 1);
  assert.ok(Math.abs(res.bbox.top - (height - res.bbox.bottom)) <= 1);
});
