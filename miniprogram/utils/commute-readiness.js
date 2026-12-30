"use strict";

const LIGHT_COLOR_RE = /(白|米|杏|浅灰|浅黄|奶白|ivory|white|cream)/i;
const RAIN_RE = /(雨|雪|阵雨|雷阵雨|暴雨|rain|snow)/i;
const SUN_RE = /(晴|多云|少云|sunny|clear)/i;
const DELICATE_RE = /(真丝|羊绒|麂皮|翻毛|缎面|silk|suede|cashmere)/i;

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function buildCommuteChecklist(outfitItems, weather, options) {
  const items = Array.isArray(outfitItems) ? outfitItems.filter(Boolean) : [];
  if (!items.length) {
    return {
      riskLevel: "low",
      alerts: [],
      tipText: ""
    };
  }

  const w = weather && typeof weather === "object" ? weather : {};
  const opts = options && typeof options === "object" ? options : {};
  const condText = `${w.text || ""} ${w.condition || ""} ${w.summary || ""}`;
  const temp = num(w.temp != null ? w.temp : w.temperature, 20);
  const lowTemp = num(w.lowTemp != null ? w.lowTemp : w.tempMin, temp);
  const highTemp = num(w.highTemp != null ? w.highTemp : w.tempMax, temp);
  const uv = num(w.uvIndex != null ? w.uvIndex : w.uv, 0);
  const wind = num(w.windScale != null ? w.windScale : w.windLevel, 2);

  const joinedText = items
    .map((x) => `${x.title || ""} ${x.subCategory || ""} ${x.color || ""} ${x.material || ""}`)
    .join(" ");

  const hasBottomLight = items.some((x) => {
    const cat = String(x.category || "").toLowerCase();
    const t = `${x.title || ""} ${x.subCategory || ""} ${x.color || ""}`;
    return (cat === "bottom" || /(裤|裙)/.test(t)) && LIGHT_COLOR_RE.test(t);
  });
  const hasDelicate = DELICATE_RE.test(joinedText);
  const hasOuter = items.some((x) => {
    const cat = String(x.category || "").toLowerCase();
    return cat === "outer" || /(外套|风衣|大衣|夹克|羽绒|西装)/.test(`${x.title || ""} ${x.subCategory || ""}`);
  });

  const alerts = [];

  if (RAIN_RE.test(condText)) {
    if (hasBottomLight) {
      alerts.push("雨天穿浅色下装易溅泥点，带折叠伞并避开积水");
    } else if (hasDelicate) {
      alerts.push("今日有降水，真丝/麂皮怕水渍，建议备伞或换防泼水外搭");
    } else {
      alerts.push("有降水提醒，记得随身带折叠伞");
    }
  }

  if (highTemp - lowTemp >= 10 && !hasOuter) {
    alerts.push(`昼夜温差 ${Math.round(highTemp - lowTemp)}℃，建议随手带一件薄外套`);
  }

  if (temp <= 8 || wind >= 5) {
    alerts.push(wind >= 5 ? "风力较大，注意挡风护颈（围巾/立领）" : "体感偏冷，出门确认保暖配饰");
  } else if (uv >= 6 || (temp >= 27 && SUN_RE.test(condText))) {
    alerts.push("日照紫外线偏强，出门备防晒与墨镜");
  }

  const scene = String(opts.scene || "").toLowerCase();
  if (scene === "interview" || scene === "formal") {
    alerts.push("正式场合出门前检查衣领平整与粘毛滚筒");
  }

  const trimmed = alerts.slice(0, 2);
  let riskLevel = "low";
  if (trimmed.length >= 2) riskLevel = "high";
  else if (trimmed.length === 1) riskLevel = "medium";

  return {
    riskLevel,
    alerts: trimmed,
    tipText: trimmed.length ? `出门快检：${trimmed.join("；")}` : ""
  };
}

module.exports = {
  buildCommuteChecklist
};
