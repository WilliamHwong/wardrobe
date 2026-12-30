// Pure 60/30/10 wardrobe color matrix analyzer (base neutrals vs muted midtones vs accent pops).
"use strict";

function classifyColorRole(colorName) {
  const c = String(colorName || "").trim();
  if (!c) return "base";
  if (/白|黑|灰|米|燕麦|象牙|炭黑|银灰/.test(c)) return "base";
  if (/卡其|藏青|深蓝|牛仔|棕|焦糖|驼|杏|军绿|鼠尾草|抹茶|莫兰迪|雾霾蓝|咖|可可/.test(c)) return "midtone";
  return "accent";
}

function analyzeWardrobeColorMatrix(wardrobeItems) {
  const list = (Array.isArray(wardrobeItems) ? wardrobeItems : []).filter(
    (item) => item && typeof item === "object" && !item.sold
  );

  let baseCount = 0;
  let midtoneCount = 0;
  let accentCount = 0;
  let classifiedCount = 0;

  list.forEach((item) => {
    const colors = Array.isArray(item.colors)
      ? item.colors.filter(Boolean)
      : String(item.colors || "")
          .split(/[、,，/\s]+/)
          .filter(Boolean);
    if (!colors.length) return;
    const role = classifyColorRole(colors[0]);
    classifiedCount += 1;
    if (role === "base") baseCount += 1;
    else if (role === "midtone") midtoneCount += 1;
    else accentCount += 1;
  });

  const denom = Math.max(1, classifiedCount);
  const basePct = classifiedCount ? Math.round((baseCount / denom) * 100) : 0;
  const midtonePct = classifiedCount ? Math.round((midtoneCount / denom) * 100) : 0;
  const accentPct = classifiedCount ? Math.max(0, 100 - basePct - midtonePct) : 0;

  // Ideal 60 / 30 / 10 distance -> 0..100 harmony score
  const deviation = Math.abs(basePct - 60) + Math.abs(midtonePct - 30) + Math.abs(accentPct - 10);
  const balanceScore = classifiedCount ? Math.max(20, Math.min(100, Math.round(100 - deviation * 0.65))) : 0;

  let advice = "为单品补充颜色标签后即可生成 60/30/10 配色矩阵诊断";
  if (classifiedCount > 0) {
    if (basePct < 45) {
      advice = "基础中性色偏少（建议 ≥50%），补 1~2 件黑白米基础款会大幅提升百搭度";
    } else if (accentPct > 25) {
      advice = "高饱和提亮色占比较高，搭配时建议用基础色下装或外套压住重心";
    } else if (accentPct === 0 && classifiedCount >= 6) {
      advice = "衣橱以稳重中性色为主，可添 1 件酒红/暖橘或丝巾作点睛提亮";
    } else {
      advice = "色系结构接近 60/30/10 黄金比例，单品间互搭效率很高";
    }
  }

  return {
    classifiedCount,
    balanceScore,
    basePct,
    midtonePct,
    accentPct,
    counts: { base: baseCount, midtone: midtoneCount, accent: accentCount },
    summaryText: classifiedCount
      ? `基础色 ${basePct}% · 过渡色 ${midtonePct}% · 提亮色 ${accentPct}%`
      : "暂无足够颜色数据",
    advice
  };
}

module.exports = {
  classifyColorRole,
  analyzeWardrobeColorMatrix
};
