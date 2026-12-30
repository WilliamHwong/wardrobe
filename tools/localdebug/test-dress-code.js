"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { evaluateDressCode, mapSceneToDressCode } = require("../../miniprogram/utils/dress-code");

test("evaluateDressCode flags wedding white dress, interview flip-flops, and outdoor heels", () => {
  const wedding = evaluateDressCode([{ category: "dresses", title: "纯白长款连衣裙" }], "wedding_guest");
  assert.equal(wedding.passed, false);
  assert.match(wedding.tipText, /避开纯白连衣裙/);

  const interview = evaluateDressCode([{ category: "shoes", title: "人字拖凉拖" }], "interview");
  assert.equal(interview.passed, false);
  assert.match(interview.tipText, /拖鞋/);

  const outdoor = evaluateDressCode([{ category: "shoes", title: "细跟高跟鞋" }], "sport");
  assert.equal(mapSceneToDressCode("sport"), "outdoor_hike");
  assert.equal(outdoor.passed, false);

  const smart = evaluateDressCode([{ category: "tops", title: "米色衬衫" }], "commute");
  assert.equal(smart.passed, true);
  assert.match(smart.tipText, /得体认证/);
});
