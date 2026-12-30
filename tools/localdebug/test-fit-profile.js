"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { parseBodyMeasures, buildFitStylingGuide } = require("../../miniprogram/utils/fit-profile");

test("parseBodyMeasures validates heights/weights and computes BMI", () => {
  const m = parseBodyMeasures({ height: "165cm", weight: "52kg", gender: "female" });
  assert.equal(m.valid, true);
  assert.equal(m.heightCm, 165);
  assert.equal(m.weightKg, 52);
  assert.equal(m.bmi, 19.1);
  assert.equal(parseBodyMeasures({ height: "", weight: "" }).valid, false);
});

test("buildFitStylingGuide produces constructive silhouette advice across height/BMI brackets", () => {
  const petite = buildFitStylingGuide({ height: "156cm", weight: "44kg", gender: "female" });
  assert.equal(petite.ready, true);
  assert.match(petite.silhouetteTag, /高腰显比例/);
  assert.ok(petite.tips.length === 2);

  const tallMale = buildFitStylingGuide({ height: "184cm", weight: "84kg", gender: "male" });
  assert.equal(tallMale.ready, true);
  assert.match(tallMale.silhouetteTag, /长款垂坠气场/);
  assert.match(tallMale.silhouetteTag, /H型利落线条/);
});
