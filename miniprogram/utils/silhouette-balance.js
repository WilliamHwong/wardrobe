"use strict";

const OVERSIZED_RE = /(宽松|廓形|oversize|阔腿|工装|蝙蝠袖|落肩|直筒宽|大码|宽松版|斗篷|风衣|大衣)/i;
const FITTED_RE = /(修身|紧身|贴身|小脚|铅笔|包臀|收腰|显瘦|微喇|烟管|打底|吊带|紧口|fitted|slim)/i;
const CROPPED_RE = /(短款|露脐|高腰短|小香风|短外套|短夹克|cropped|crop)/i;
const LONG_RE = /(长款|过膝|拖地|落地|高腰长|长裤|长裙|半身长裙|风衣|大衣|maxi|long)/i;

function resolveSlot(item) {
  const cat = String(item && item.category ? item.category : "").toLowerCase();
  if (cat === "bottom") return "bottom";
  if (cat === "outer") return "outer";
  if (cat === "top") return "top";
  if (cat === "dress") return "dress";
  const sub = String(item && (item.subCategory || item.title) ? (item.subCategory || item.title) : "");
  if (/(连衣裙)/.test(sub)) return "dress";
  if (/(裤|裙)/.test(sub)) return "bottom";
  if (/(外套|风衣|大衣|夹克|西装|羽绒|开衫)/.test(sub)) return "outer";
  if (/(T恤|衬衫|毛衣|卫衣|针织|打底|上衣|吊带|背心)/.test(sub)) return "top";
  return "other";
}

function inferItemSilhouette(item) {
  if (!item || typeof item !== "object") {
    return { slot: "other", volume: "regular", length: "regular" };
  }
  const text = [
    item.fit,
    item.silhouette,
    item.title,
    item.subCategory,
    Array.isArray(item.styleTags) ? item.styleTags.join(" ") : ""
  ]
    .filter(Boolean)
    .join(" ");

  let volume = "regular";
  if (OVERSIZED_RE.test(text)) {
    volume = "oversized";
  } else if (FITTED_RE.test(text)) {
    volume = "fitted";
  }

  let length = "regular";
  if (CROPPED_RE.test(text)) {
    length = "cropped";
  } else if (LONG_RE.test(text)) {
    length = "long";
  }

  return {
    slot: resolveSlot(item),
    volume,
    length
  };
}

function evaluateSilhouetteBalance(items) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (list.length < 2) {
    return {
      score: 100,
      balance: "incomplete",
      tipText: "",
      topFit: "",
      bottomFit: "",
      suggestions: []
    };
  }

  let topInfo = null;
  let outerInfo = null;
  let bottomInfo = null;

  for (let i = 0; i < list.length; i += 1) {
    const info = inferItemSilhouette(list[i]);
    if (info.slot === "top" && !topInfo) topInfo = info;
    else if (info.slot === "outer" && !outerInfo) outerInfo = info;
    else if (info.slot === "bottom" && !bottomInfo) bottomInfo = info;
  }

  const upper = topInfo || outerInfo;
  if (!upper || !bottomInfo) {
    return {
      score: 100,
      balance: "incomplete",
      tipText: "",
      topFit: upper ? upper.volume : "",
      bottomFit: bottomInfo ? bottomInfo.volume : "",
      suggestions: []
    };
  }

  const topVol = outerInfo && outerInfo.volume === "oversized" ? "oversized" : upper.volume;
  const botVol = bottomInfo.volume;
  const topLen = upper.length;
  const botLen = bottomInfo.length;

  let score = 88;
  let balance = "balanced";
  let tipText = "廓形比例：版型均衡自然，日常耐看";
  const suggestions = [];

  if (topLen === "cropped" && (botLen === "long" || botVol === "oversized")) {
    score = 96;
    balance = "elongated";
    tipText = "廓形比例：上短下长黄金分割，视觉拉长腿部线条";
  } else if (
    (topVol === "oversized" && botVol === "fitted") ||
    (topVol === "fitted" && botVol === "oversized")
  ) {
    score = 95;
    balance = "contrasted";
    tipText = topVol === "oversized"
      ? "廓形比例：上松下紧层次分明，利落显瘦"
      : "廓形比例：上紧下松收放有度，凸显腰臀比例";
  } else if (topVol === "oversized" && botVol === "oversized") {
    score = 68;
    balance = "bulky";
    tipText = "廓形提醒：上下均偏宽松，建议塞衣角或配腰带明确腰线";
    suggestions.push("塞入上衣下摆或搭配细腰带突出高腰线");
    suggestions.push("可将下装换为直筒/微修身裤型平衡体量感");
  } else if (topVol === "fitted" && botVol === "fitted" && (!outerInfo || outerInfo.volume === "fitted")) {
    score = 78;
    balance = "tight";
    tipText = "廓形提醒：上下均偏修身，外搭微宽松外套会更有松弛感";
    suggestions.push("叠穿一件微宽松衬衫或西装外套增加层次");
  }

  return {
    score,
    balance,
    tipText,
    topFit: topVol,
    bottomFit: botVol,
    suggestions
  };
}

module.exports = {
  inferItemSilhouette,
  evaluateSilhouetteBalance
};
