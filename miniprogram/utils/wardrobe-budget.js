// Pure wardrobe budget, resale recovery ledger, and sunken-cost analyzer.
"use strict";

function parseYuan(value) {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? value : 0;
  const cleaned = String(value || "").replace(/[^0-9.]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function summarizeCategorySpend(items) {
  const buckets = Object.create(null);
  let totalSpend = 0;

  (Array.isArray(items) ? items : []).forEach((item) => {
    if (!item || typeof item !== "object") return;
    const price = parseYuan(item.purchasePrice);
    if (price <= 0) return;
    const cat = String(item.category || "other").trim() || "other";
    buckets[cat] = (buckets[cat] || 0) + price;
    totalSpend += price;
  });

  return Object.keys(buckets)
    .map((category) => ({
      category,
      spend: Math.round(buckets[category] * 100) / 100,
      sharePct: totalSpend > 0 ? Math.round((buckets[category] / totalSpend) * 100) : 0
    }))
    .sort((a, b) => b.spend - a.spend);
}

function evaluateBudgetAlert(netSpend, annualBudget) {
  const budget = Math.max(0, Number(annualBudget) || 0);
  if (budget <= 0) {
    return { status: "unset", usagePct: 0, label: "未设年度预算" };
  }
  const pct = Math.round((netSpend / budget) * 100);
  if (pct >= 100) return { status: "over", usagePct: pct, label: `已超预算 (${pct}%)` };
  if (pct >= 80) return { status: "warn", usagePct: pct, label: `接近预算上限 (${pct}%)` };
  return { status: "healthy", usagePct: pct, label: `预算充裕 (${pct}%)` };
}

function buildBudgetLedger(wardrobeItems, options = {}) {
  const list = Array.isArray(wardrobeItems) ? wardrobeItems.filter((i) => i && typeof i === "object") : [];
  const annualBudget = Number(options.annualBudget) > 0 ? Number(options.annualBudget) : 5000;

  let totalSpend = 0;
  let idleSpend = 0;
  let recoveredAmount = 0;
  let pricedCount = 0;
  let soldCount = 0;
  let totalWears = 0;

  list.forEach((item) => {
    const price = parseYuan(item.purchasePrice);
    const wears = Math.max(0, Math.floor(Number(item.wearCount || 0)));
    totalWears += wears;
    if (price > 0) {
      totalSpend += price;
      pricedCount += 1;
    }
    const isSold = Boolean(item.sold || item.transferStatus === "sold");
    if (isSold) {
      soldCount += 1;
      const resale = parseYuan(item.transferPriceText || item.resalePrice);
      recoveredAmount += resale > 0 ? resale : Math.round(price * 0.35);
    } else if (item.isIdle || wears === 0) {
      idleSpend += price;
    }
  });

  totalSpend = Math.round(totalSpend * 100) / 100;
  idleSpend = Math.round(idleSpend * 100) / 100;
  recoveredAmount = Math.round(recoveredAmount * 100) / 100;
  const netSpend = Math.round(Math.max(0, totalSpend - recoveredAmount) * 100) / 100;
  const avgCpw = totalWears > 0 && netSpend > 0 ? Math.round((netSpend / totalWears) * 10) / 10 : 0;
  const budgetAlert = evaluateBudgetAlert(netSpend, annualBudget);
  const categorySpend = summarizeCategorySpend(list);

  return {
    itemCount: list.length,
    pricedCount,
    soldCount,
    totalSpend,
    idleSpend,
    recoveredAmount,
    netSpend,
    avgCpw,
    annualBudget,
    budgetAlert,
    categorySpend,
    summaryText: pricedCount > 0
      ? `净投入 ¥${Math.round(netSpend)} · 已回血 ¥${Math.round(recoveredAmount)} · 均次 ¥${avgCpw}`
      : "为衣物补充购入价即可自动核算衣橱净投入与回血账本"
  };
}

module.exports = {
  parseYuan,
  summarizeCategorySpend,
  evaluateBudgetAlert,
  buildBudgetLedger
};
