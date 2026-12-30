"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { formatEnvCheckResult } = require("../../miniprogram/utils/env-check-summary");

test("formatEnvCheckResult surfaces securityWarnings and healthy security check row", () => {
  const clean = formatEnvCheckResult({
    ok: true,
    build: "2026-12-30.1",
    wardrobeTransparentRoute: { provider: "fastapi" },
    missing: [],
    securityWarnings: []
  });
  assert.equal(clean.ok, true);
  assert.equal(clean.summary, "云端环境就绪");
  assert.equal(clean.rows.length, 3);
  assert.equal(clean.rows[2].label, "云端安全体检");
  assert.equal(clean.rows[2].ok, true);

  const warned = formatEnvCheckResult({
    ok: true,
    build: "2026-12-30.1",
    transparentProvider: "fastapi",
    missing: [],
    securityWarnings: ["RELAY_SIGNING_SECRET 长度不足 32 位"]
  });
  assert.equal(warned.ok, false);
  assert.equal(warned.summary, "1 项安全提醒");
  assert.equal(warned.rows[2].ok, false);
  assert.match(warned.rows[2].value, /RELAY_SIGNING_SECRET/);
});
