// Pure Wardrobe Wrapped (annual/monthly outfit review & style persona generator).
"use strict";

const { buildBudgetLedger, parseYuan } = require("./wardrobe-budget");
const { summarizeTasteProfile } = require("./taste-profile");
const { resolveCheckinTier, rankTopWornItems } = require("./profile-streak");

function classifyStylePersona(stats) {
  const s = stats && typeof stats === "object" ? stats : {};
  const avgCpw = Number(s.avgCpw || 0);
  const totalRecords = Number(s.totalRecords || 0);
  const recovered = Number(s.recoveredAmount || 0);
  const topColors = Array.isArray(s.topColors) ? s.topColors : [];
  const neutralOnly =
    topColors.length > 0 && topColors.every((c) => /白|黑|灰|米|卡其|藏青|燕麦/.test(String(c)));

  if (avgCpw > 0 && avgCpw <= 25 && totalRecords >= 10) {
    return { id: "actuary", title: "高性价比精算师", tagline: "每一件衣服都被穿出了超值回报" };
  }
  if (recovered >= 500) {
    return { id: "circular", title: "循环时尚主理人", tagline: "断舍离与回血并行，衣橱常穿常新" };
  }
  if (neutralOnly) {
    return { id: "minimalist", title: "极简胶囊建筑师", tagline: "克制低饱和配色，轻松穿出高级质感" };
  }
  if (totalRecords >= 20) {
    return { id: "curator", title: "灵感穿搭收藏家", tagline: "坚持每日打卡，用穿搭记录生活章节" };
  }
  return { id: "explorer", title: "风格探索生活家", tagline: "正在打造独一无二的私人胶囊衣橱" };
}

function findBestValueChampion(items) {
  let best = null;
  (Array.isArray(items) ? items : []).forEach((item) => {
    if (!item || typeof item !== "object" || item.sold) return;
    const price = parseYuan(item.purchasePrice);
    const wears = Math.max(0, Math.floor(Number(item.wearCount || 0)));
    if (price <= 0 || wears <= 0) return;
    const cpw = Math.round((price / wears) * 10) / 10;
    if (!best || cpw < best.cpw) {
      best = {
        id: String(item.id || ""),
        title: String(item.title || item.name || "未命名单品").trim(),
        wearCount: wears,
        cpw,
        cpwText: `¥${cpw}/次`
      };
    }
  });
  return best;
}

function buildWardrobeWrapped(state, options = {}) {
  const src = state && typeof state === "object" ? state : {};
  const label = String(options.periodLabel || "我的衣橱穿搭战报").trim();
  const items = Array.isArray(src.wardrobeItems) ? src.wardrobeItems.filter((i) => i && !i.sold) : [];
  const allItems = Array.isArray(src.wardrobeItems) ? src.wardrobeItems.filter(Boolean) : [];
  const records = Array.isArray(src.outfitRecords) ? src.outfitRecords : [];

  const ledger = buildBudgetLedger(allItems);
  const taste = summarizeTasteProfile(src.tasteProfile);
  const tier = resolveCheckinTier(records.length);
  const topWorn = rankTopWornItems(items, 1);
  const mvpItem = topWorn.length ? topWorn[0] : null;
  const bestValueItem = findBestValueChampion(items);
  const persona = classifyStylePersona({
    avgCpw: ledger.avgCpw,
    totalRecords: records.length,
    recoveredAmount: ledger.recoveredAmount,
    topColors: taste.topColors
  });

  const wrapped = {
    periodLabel: label,
    persona,
    tierTitle: tier.title,
    itemCount: items.length,
    totalRecords: records.length,
    netSpendText: `¥${Math.round(ledger.netSpend)}`,
    recoveredText: `¥${Math.round(ledger.recoveredAmount)}`,
    avgCpwText: ledger.avgCpw > 0 ? `¥${ledger.avgCpw}/次` : "--",
    topColorsText: taste.topColors.length ? taste.topColors.join(" · ") : "多元探索中",
    mvpItem,
    bestValueItem
  };
  wrapped.shareText = formatWrappedShareText(wrapped);
  return wrapped;
}

function formatWrappedShareText(wrapped) {
  const w = wrapped && typeof wrapped === "object" ? wrapped : {};
  const lines = [
    `【${w.periodLabel || "我的 AI 衣橱战报"}】`,
    `风格人格：${(w.persona && w.persona.title) || "风格探索生活家"}（${w.tierTitle || "初入衣橱"}）`,
    `在库单品：${w.itemCount || 0} 件 · 累计穿搭打卡：${w.totalRecords || 0} 次`,
    `衣橱净投入：${w.netSpendText || "¥0"} · 已回血：${w.recoveredText || "¥0"} · 均次成本：${w.avgCpwText || "--"}`
  ];
  if (w.mvpItem) {
    lines.push(`本命战袍：${w.mvpItem.title}（已穿 ${w.mvpItem.wearCount} 次）`);
  }
  if (w.bestValueItem) {
    lines.push(`性价比冠军：${w.bestValueItem.title}（${w.bestValueItem.cpwText}）`);
  }
  lines.push("—— 来自 AI 衣橱 · 私人穿搭志");
  return lines.join("\n");
}

module.exports = {
  classifyStylePersona,
  findBestValueChampion,
  buildWardrobeWrapped,
  formatWrappedShareText
};
