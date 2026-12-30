"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  parseYuan,
  summarizeCategorySpend,
  evaluateBudgetAlert,
  buildBudgetLedger
} = require("../../miniprogram/utils/wardrobe-budget");

test("parseYuan and evaluateBudgetAlert handle currency strings and thresholds", () => {
  assert.equal(parseYuan("¥299.50"), 299.5);
  assert.equal(parseYuan("189元"), 189);
  assert.equal(parseYuan(""), 0);

  assert.equal(evaluateBudgetAlert(1200, 5000).status, "healthy");
  assert.equal(evaluateBudgetAlert(4200, 5000).status, "warn");
  assert.equal(evaluateBudgetAlert(5500, 5000).status, "over");
});

test("buildBudgetLedger computes net spend, resale recovery, idle cost, and CPW", () => {
  const ledger = buildBudgetLedger(
    [
      { id: "1", category: "outerwear", purchasePrice: "1000", wearCount: 10 },
      { id: "2", category: "tops", purchasePrice: "300", wearCount: 0, isIdle: true },
      { id: "3", category: "bags", purchasePrice: "800", sold: true, transferPriceText: "¥500", wearCount: 5 }
    ],
    { annualBudget: 2000 }
  );

  assert.equal(ledger.totalSpend, 2100);
  assert.equal(ledger.recoveredAmount, 500);
  assert.equal(ledger.netSpend, 1600);
  assert.equal(ledger.idleSpend, 300);
  assert.equal(ledger.budgetAlert.status, "warn");
  assert.equal(summarizeCategorySpend([
    { category: "outerwear", purchasePrice: "1000" },
    { category: "tops", purchasePrice: "250" }
  ])[0].category, "outerwear");
  assert.match(ledger.summaryText, /净投入 ¥1600/);
});
