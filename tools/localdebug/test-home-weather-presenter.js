"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { parseTempNumber, presentHomeWeather } = require("../../miniprogram/utils/home-weather-presenter");

test("presentHomeWeather emits rain, wind, and temperature swing badges cleanly", () => {
  assert.equal(parseTempNumber("18℃"), 18);
  assert.equal(parseTempNumber("-3°C"), -3);

  const res = presentHomeWeather({
    city: "杭州",
    weather: "小雨转大风",
    temperature: 7,
    lowest: 4,
    highest: 15
  });
  assert.equal(res.temperatureSwing, 11);
  assert.equal(res.currentTempText, "7°C");
  const ids = res.badges.map((b) => b.id);
  assert.ok(ids.includes("rain"));
  assert.ok(ids.includes("wind"));
  assert.ok(ids.includes("swing"));
  assert.ok(ids.includes("cold"));
  assert.match(res.summaryLine, /杭州/);
});
