"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  createEmptyTasteProfile,
  recordTasteFeedback,
  scoreItemByTaste,
  rankOutfitsByTaste,
  summarizeTasteProfile
} = require("../../miniprogram/utils/taste-profile");

test("recordTasteFeedback learns from wear confirmations, swaps, and skips immutably", () => {
  const p0 = createEmptyTasteProfile();
  const shirt = { id: "i1", colors: ["米色", "白色"], styles: ["极简通勤"] };
  const neon = { id: "i2", colors: ["荧光绿"], styles: ["街头"] };

  const p1 = recordTasteFeedback(p0, "wear_confirm", { items: [shirt], sceneId: "commute" });
  assert.equal(p0.totalEvents, 0);
  assert.equal(p1.totalEvents, 1);
  assert.equal(p1.colorWeights["米色"], 3);
  assert.equal(p1.styleWeights["极简通勤"], 3);

  const p2 = recordTasteFeedback(p1, "slot_replace", { replacedItem: neon, chosenItem: shirt, sceneId: "commute" });
  assert.equal(p2.colorWeights["荧光绿"], -1);
  assert.equal(p2.colorWeights["米色"], 4.5);

  const p3 = recordTasteFeedback(p2, "batch_skip", { items: [neon] });
  assert.equal(p3.colorWeights["荧光绿"], -3);

  const summary = summarizeTasteProfile(p3);
  assert.ok(summary.topColors.includes("米色"));
  assert.ok(summary.avoidedColors.includes("荧光绿"));
  assert.match(summary.summaryText, /偏爱/);
});

test("rankOutfitsByTaste promotes outfits aligned with learned user aesthetic preferences", () => {
  let profile = createEmptyTasteProfile();
  const liked = { id: "a1", colors: ["燕麦色", "白色"], styles: ["法式"] };
  const skipped = { id: "b1", colors: ["亮橙"], styles: ["街头"] };

  profile = recordTasteFeedback(profile, "wear_confirm", { items: [liked], sceneId: "date" });
  profile = recordTasteFeedback(profile, "wear_confirm", { items: [liked], sceneId: "date" });
  profile = recordTasteFeedback(profile, "batch_skip", { items: [skipped], sceneId: "date" });

  assert.ok(scoreItemByTaste(profile, liked, "date").boost > 0);
  assert.ok(scoreItemByTaste(profile, skipped, "date").boost < 0);

  const ranked = rankOutfitsByTaste(
    profile,
    [
      { id: "cand-skip", baseScore: 80, items: [skipped] },
      { id: "cand-like", baseScore: 78, items: [liked] }
    ],
    "date"
  );
  assert.equal(ranked[0].id, "cand-like");
  assert.match(ranked[0].tasteReason, /偏好色系/);
});
