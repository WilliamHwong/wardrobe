"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { describeTransparentProvider, formatEnvCheckResult } = require("../../miniprogram/utils/env-check-summary");

test("describeTransparentProvider maps provider modes cleanly", () => {
  assert.match(describeTransparentProvider("fastapi"), /FastAPI/);
  assert.match(describeTransparentProvider("aliyun-dashscope"), /阿里云直连/);
  assert.match(describeTransparentProvider(""), /未配置/);
});

test("formatEnvCheckResult handles ready, missing env, and error cases without leaking secrets", () => {
  const ready = formatEnvCheckResult({
    ok: true,
    build: "2026-12-27.1",
    transparentProvider: "aliyun-dashscope",
    missing: []
  });
  assert.equal(ready.ok, true);
  assert.equal(ready.summary, "云端环境就绪");
  assert.equal(ready.rows.length, 2);

  const missing = formatEnvCheckResult({
    ok: false,
    transparentProvider: "fastapi",
    missing: ["RELAY_SIGNING_SECRET", "WARDROBE_TRANSPARENT_BASE_URL"]
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.rows.length, 3);
  assert.match(missing.rows[2].value, /RELAY_SIGNING_SECRET/);

  const errRes = formatEnvCheckResult(null, new Error("wx.cloud not initialized"));
  assert.equal(errRes.ok, false);
  assert.equal(errRes.summary, "云端探活失败");
});
