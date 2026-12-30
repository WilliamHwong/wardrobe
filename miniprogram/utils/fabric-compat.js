"use strict";

const FABRIC_RULES = [
  { key: "wool", label: "羊毛/羊绒", pattern: /(羊毛|羊绒|毛呢|马海毛|羊驼|羊羔绒|cashmere|wool)/i },
  { key: "silk", label: "真丝/缎面", pattern: /(真丝|桑蚕丝|丝绸|缎面|醋酸|silk|satin)/i },
  { key: "polyester", label: "化纤/涤纶", pattern: /(涤纶|聚酯|化纤|晴纶|腈纶|摇粒绒|雪纺|polyester|acrylic|fleece)/i },
  { key: "shell", label: "防风尼龙/冲锋衣", pattern: /(冲锋衣|尼龙|锦纶|防风|防晒衣|羽绒服|nylon|shell)/i },
  { key: "knit", label: "针织/毛衣", pattern: /(针织|毛衣|卫衣|开衫|打底衫|knit|sweater)/i },
  { key: "cotton", label: "纯棉", pattern: /(纯棉|全棉|精梳棉|棉质|牛津纺|棉T|cotton)/i },
  { key: "linen", label: "亚麻", pattern: /(亚麻|棉麻|天丝|苎麻|linen|tencel)/i },
  { key: "denim", label: "牛仔", pattern: /(牛仔|丹宁|denim)/i },
  { key: "leather", label: "皮革", pattern: /(皮衣|真皮|皮裙|皮裤|麂皮|leather|suede)/i }
];

function detectItemFabrics(item) {
  if (!item || typeof item !== "object") return [];
  const text = [
    item.material,
    item.fabric,
    item.title,
    item.subCategory,
    item.category,
    Array.isArray(item.styleTags) ? item.styleTags.join(" ") : ""
  ]
    .filter(Boolean)
    .join(" ");
  if (!text) return [];
  const matched = [];
  for (let i = 0; i < FABRIC_RULES.length; i += 1) {
    if (FABRIC_RULES[i].pattern.test(text)) {
      matched.push(FABRIC_RULES[i].key);
    }
  }
  return matched;
}

function parseNumeric(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function evaluateFabricCompatibility(items, weather) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (list.length < 2) {
    return {
      score: 100,
      level: "neutral",
      headline: "",
      tipText: "",
      warnings: [],
      fabrics: []
    };
  }

  const fabricSet = new Set();
  for (let i = 0; i < list.length; i += 1) {
    const keys = detectItemFabrics(list[i]);
    for (let j = 0; j < keys.length; j += 1) {
      fabricSet.add(keys[j]);
    }
  }

  const fabrics = Array.from(fabricSet);
  if (fabrics.length < 2) {
    return {
      score: 100,
      level: "neutral",
      headline: "",
      tipText: "",
      warnings: [],
      fabrics
    };
  }

  const w = weather && typeof weather === "object" ? weather : {};
  const temp = parseNumeric(w.temp != null ? w.temp : w.temperature, 20);
  const humidity = parseNumeric(w.humidity, 50);

  const has = (key) => fabricSet.has(key);
  const warnings = [];
  let score = 96;

  const hasWoolOrKnit = has("wool") || has("knit");
  const hasSyntheticOrShell = has("polyester") || has("shell");
  const hasNaturalBreathable = has("cotton") || has("linen");

  if (hasWoolOrKnit && hasSyntheticOrShell && (temp <= 18 || humidity <= 45)) {
    score -= 18;
    warnings.push("羊毛/针织叠穿化纤易起静电，建议内搭纯棉打底或喷防静电喷雾");
  }

  if (hasSyntheticOrShell && hasWoolOrKnit && (temp >= 22 || humidity >= 75)) {
    score -= 20;
    warnings.push("偏暖或高湿天气化纤叠穿针织易闷热，建议换成纯棉/亚麻内搭");
  }

  if ((has("silk") || has("wool")) && (has("denim") || has("leather"))) {
    score -= 12;
    warnings.push("真丝/羊绒贴近粗糙牛仔或皮衣易勾丝起球，注意做好内衬隔离");
  }

  score = Math.max(40, Math.min(100, score));

  let level = "great";
  let headline = "面料叠穿舒适协调";
  if (warnings.length > 0) {
    level = score < 75 ? "caution" : "notice";
    headline = "面料叠穿提醒";
  } else if (hasNaturalBreathable) {
    headline = "天然面料透气亲肤";
  }

  const tipText = warnings.length > 0
    ? `面料贴士：${warnings[0]}`
    : (hasNaturalBreathable ? "面料贴士：棉麻天然透气组合，全天体感更舒适" : "");

  return {
    score,
    level,
    headline,
    tipText,
    warnings,
    fabrics
  };
}

module.exports = {
  detectItemFabrics,
  evaluateFabricCompatibility
};
