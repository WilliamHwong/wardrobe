"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { EventEmitter } = require("node:events");
const { URL } = require("node:url");
const { test } = require("node:test");

const gatewayPath = path.resolve(__dirname, "../../cloudfunctions/aiGateway/index.js");
const gatewaySource = fs.readFileSync(gatewayPath, "utf8");
const STRONG_SECRET = "9f3a8c1e7b2d5046a1c8e3f90b4d6285a7e1c9d3f50284b6e8a0c2d4f613579b";

function loadGateway(envOverrides = {}, plannedResponses = []) {
  const exports = {};
  const calls = [];
  const httpsStub = {
    request(reqOptions, callback) {
      const req = new EventEmitter();
      const idx = calls.push({ ...reqOptions, body: "" }) - 1;
      req.write = (chunk) => { calls[idx].body += chunk.toString(); };
      req.destroy = () => {};
      req.end = () => {
        const planned = plannedResponses[idx] || { status: 500, body: {} };
        queueMicrotask(() => {
          const res = new EventEmitter();
          res.statusCode = planned.status || 200;
          res.headers = planned.headers || {};
          callback(res);
          res.emit("data", Buffer.from(JSON.stringify(planned.body || {})));
          res.emit("end");
        });
      };
      return req;
    }
  };
  const sandbox = {
    exports,
    Buffer,
    setTimeout,
    clearTimeout,
    console: { log() {}, error() {}, warn() {} },
    process: {
      version: process.version,
      env: {
        WARDROBE_TRANSPARENT_BASE_URL: "https://api.invalid",
        RELAY_SIGNING_SECRET: STRONG_SECRET,
        ARCAI_HOST: "https://api.example.com/v1",
        ARCAI_VISION_API_KEY: "stub-arcai-key",
        ARCAI_VISION_MODEL: "stub-vision-model",
        ...envOverrides
      }
    },
    require(name) {
      if (name === "crypto") return crypto;
      if (name === "https") return httpsStub;
      if (name === "url") return { URL };
      if (name === "wx-server-sdk") {
        return {
          DYNAMIC_CURRENT_ENV: "stub-env",
          init() {},
          getWXContext: () => ({ SOURCE: "wx_trigger,scf" })
        };
      }
      throw new Error(`Unexpected require: ${name}`);
    }
  };
  vm.runInNewContext(gatewaySource, sandbox, { filename: gatewayPath });
  return { exports, calls };
}

test("envCheck passes security audit with strong random secret and never leaks secret value", async () => {
  const { exports } = loadGateway();
  const res = await exports.main({ action: "envCheck" });
  assert.equal(res.ok, true);
  assert.equal(res.transparentProvider, "fastapi");
  assert.equal(res.securityOk, true);
  assert.deepEqual(Array.from(res.securityWarnings), []);
  assert.equal(JSON.stringify(res).includes(STRONG_SECRET.slice(0, 12)), false);
});

test("envCheck flags weak, placeholder, and short RELAY_SIGNING_SECRET without leaking it", async () => {
  const { exports } = loadGateway({ RELAY_SIGNING_SECRET: "changeme-placeholder" });
  const res = await exports.main({ action: "envCheck" });
  assert.equal(res.ok, true);
  assert.equal(res.securityOk, false);
  assert.ok(res.securityWarnings.length >= 2);
  assert.equal(JSON.stringify(res).includes("changeme-placeholder"), false);
});

test("wardrobeTransparent rejects path-traversal itemId before issuing any HTTP request", async () => {
  const { exports, calls } = loadGateway();
  const res = await exports.main({
    action: "wardrobeTransparent",
    purpose: "wardrobe-transparent",
    image_url: "https://source.invalid/a.jpg",
    owner: "user_1",
    itemId: "../etc/passwd",
    outputId: "a".repeat(32)
  });
  assert.equal(res.error, "AI_GATEWAY_FASTAPI_INVALID_IMAGE_INPUT");
  assert.equal(calls.length, 0);
});

test("wardrobeTransparent propagates wardrobe-api v1.4.0 429 AUTH_TEMPORARILY_BLOCKED and 413 PAYLOAD_TOO_LARGE", async () => {
  const fx429 = loadGateway({}, [
    {
      status: 429,
      headers: { "retry-after": "120" },
      body: { detail: { code: "AUTH_TEMPORARILY_BLOCKED", message: "Too many auth failures" } }
    }
  ]);
  const r429 = await fx429.exports.main({
    action: "wardrobeTransparent",
    purpose: "wardrobe-transparent",
    image_url: "https://source.invalid/a.jpg",
    owner: "user_1",
    itemId: "item-1",
    outputId: "a".repeat(32)
  });
  assert.equal(r429.error, "AI_GATEWAY_FASTAPI_AUTH_TEMPORARILY_BLOCKED");

  const fx413 = loadGateway({}, [
    {
      status: 413,
      body: { detail: { code: "PAYLOAD_TOO_LARGE", message: "Payload too large" } }
    }
  ]);
  const r413 = await fx413.exports.main({
    action: "wardrobeTransparent",
    purpose: "wardrobe-transparent",
    image_url: "https://source.invalid/a.jpg",
    owner: "user_1",
    itemId: "item-2",
    outputId: "b".repeat(32)
  });
  assert.equal(r413.error, "AI_GATEWAY_FASTAPI_PAYLOAD_TOO_LARGE");
});
