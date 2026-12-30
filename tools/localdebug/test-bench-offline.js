"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { runOfflineBenchmarks } = require("../bench-offline");

test("offline micro-benchmarks complete smoothly with sub-50ms p95 on 200-item wardrobe", () => {
  const report = runOfflineBenchmarks(200, 5);
  assert.equal(report.itemCount, 200);
  assert.equal(report.results.length, 5);
  report.results.forEach((entry) => {
    assert.ok(entry.avgMs >= 0);
    assert.ok(entry.p95Ms < 50, `${entry.name} p95 ${entry.p95Ms}ms exceeded 50ms`);
  });
});
