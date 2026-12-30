"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  lookupErrorCode,
  listErrorGroups,
  formatUserMessage
} = require("../../miniprogram/utils/error-catalog");

test("v1.4.0 gateway-security error codes resolve cleanly", () => {
  assert.ok(listErrorGroups().includes("gateway-security"));

  const blocked = lookupErrorCode("AI_GATEWAY_FASTAPI_AUTH_TEMPORARILY_BLOCKED");
  assert.ok(blocked);
  assert.equal(blocked.group, "gateway-security");
  assert.equal(blocked.retryable, true);
  assert.match(blocked.fixHint, /RELAY_SIGNING_SECRET_PREVIOUS/);

  const tooLarge = lookupErrorCode("AI_GATEWAY_FASTAPI_PAYLOAD_TOO_LARGE");
  assert.ok(tooLarge);
  assert.equal(tooLarge.retryable, false);

  assert.match(formatUserMessage("AI_GATEWAY_FASTAPI_HTTP_413"), /过大/);
  assert.match(formatUserMessage("AI_GATEWAY_FASTAPI_HTTP_429"), /频繁/);
  assert.match(formatUserMessage("AI_GATEWAY_INVALID_ITEM_ID"), /非法/);
});
