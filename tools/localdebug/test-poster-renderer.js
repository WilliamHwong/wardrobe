"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { buildOotdPosterSpec } = require("../../miniprogram/utils/poster-layout");
const { renderOotdPosterToContext } = require("../../miniprogram/utils/poster-renderer");

function createMockCanvasContext() {
  const calls = [];
  return {
    calls,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    fillRect(...args) { calls.push(["fillRect", ...args]); },
    beginPath() { calls.push(["beginPath"]); },
    moveTo(...args) { calls.push(["moveTo", ...args]); },
    arcTo(...args) { calls.push(["arcTo", ...args]); },
    closePath() { calls.push(["closePath"]); },
    fill() { calls.push(["fill", this.fillStyle]); },
    stroke() { calls.push(["stroke", this.strokeStyle]); },
    fillText(text, x, y) { calls.push(["fillText", text, x, y]); },
    drawImage(...args) { calls.push(["drawImage", ...args]); }
  };
}

test("renderOotdPosterToContext draws full editorial poster and images onto Canvas 2D", () => {
  const spec = buildOotdPosterSpec({
    themeId: "linen",
    lookName: "无印亚麻周末装",
    scoreText: "95分",
    items: [
      { id: "i1", title: "亚麻衬衫", image: "img1" },
      { id: "i2", title: "卡其阔腿裤", image: "img2" }
    ]
  });
  const ctx = createMockCanvasContext();
  const res = renderOotdPosterToContext(ctx, spec, { i1: { mock: 1 }, i2: { mock: 2 } });

  assert.equal(res.ok, true);
  assert.equal(res.drawnItems, 2);
  assert.equal(res.drawnImages, 2);
  assert.ok(ctx.calls.some((c) => c[0] === "fillText" && c[1] === "无印亚麻周末装"));
  assert.ok(ctx.calls.some((c) => c[0] === "fillText" && c[1] === "95分"));
  assert.throws(() => renderOotdPosterToContext(null, spec), /INVALID_POSTER_RENDER_INPUT/);
});
