"use strict";

const NEUTRAL_COLORS = ["黑", "白", "灰", "米", "杏", "卡其", "棕", "驼", "藏蓝", "深蓝"];
const DELICATE_RAIN_RE = /(麂皮|翻毛|帆布|布鞋|小白鞋|浅白|米白|草编|网面|suede|canvas)/i;
const WATERPROOF_SHOE_RE = /(皮鞋|乐福|马丁|切尔西|短靴|雨靴|皮靴|牛津|德比|防水|leather|boot)/i;
const FORMAL_SHOE_RE = /(乐福|牛津|德比|高跟|玛丽珍|皮鞋|切尔西|尖头|穆勒)/i;
const CASUAL_SHOE_RE = /(运动|老爹|板鞋|小白鞋|帆布|德训|跑鞋|凉鞋|拖鞋)/i;
const FORMAL_BAG_RE = /(托特|公文|手提|风琴|凯莉|单肩皮|通勤包|腋下)/i;
const CASUAL_BAG_RE = /(双肩|帆布|斜挎|腰包|水桶|邮差|尼龙)/i;

function normalizeText(item) {
  if (!item || typeof item !== "object") return "";
  return [item.title, item.subCategory, item.color, item.material, item.category]
    .filter(Boolean)
    .join(" ");
}

function isShoeItem(item) {
  const cat = String(item && item.category ? item.category : "").toLowerCase();
  if (cat === "shoes" || cat === "shoe") return true;
  return /(鞋|靴|乐福|牛津|德比|马丁|玛丽珍|穆勒)/.test(normalizeText(item));
}

function isBagItem(item) {
  const cat = String(item && item.category ? item.category : "").toLowerCase();
  const txt = normalizeText(item);
  if (cat === "bag" || cat === "bags") return true;
  if (cat === "accessory" && /(包|托特|双肩|斜挎|手提|腰包|邮差)/.test(txt)) return true;
  return /(托特包|双肩包|斜挎包|单肩包|手提包|公文包|腋下包|帆布包|邮差包|水桶包)/.test(txt);
}

function extractColorToken(item) {
  const raw = String((item && item.color) || (item && item.title) || "");
  for (let i = 0; i < NEUTRAL_COLORS.length; i += 1) {
    if (raw.includes(NEUTRAL_COLORS[i])) return NEUTRAL_COLORS[i];
  }
  const colorMatch = raw.match(/(红|粉|绿|蓝|紫|黄|橙|酒红|军绿|焦糖|奶白)/);
  return colorMatch ? colorMatch[1] : "";
}

function isRainyWeather(weather) {
  if (!weather || typeof weather !== "object") return false;
  const text = `${weather.text || ""} ${weather.condition || ""} ${weather.summary || ""}`;
  return /(雨|雪|暴雨|阵雨|小雨|rain|snow)/i.test(text);
}

function scoreCandidate(candidate, context, kind) {
  const txt = normalizeText(candidate);
  const color = extractColorToken(candidate);
  let score = 70;
  const reasons = [];

  if (color && context.outfitColors.includes(color)) {
    score += 18;
    reasons.push(`与穿搭「${color}」色呼应`);
  } else if (color && NEUTRAL_COLORS.includes(color)) {
    score += 10;
    reasons.push("中性百搭色不易出错");
  }

  const formalScene = ["commute", "interview", "formal", "business"].includes(context.scene);
  if (kind === "shoe") {
    if (context.rainy) {
      if (DELICATE_RAIN_RE.test(txt)) {
        score -= 28;
        reasons.push("雨天易脏湿");
      } else if (WATERPROOF_SHOE_RE.test(txt)) {
        score += 15;
        reasons.push("耐雨防污更稳妥");
      }
    }
    if (formalScene && FORMAL_SHOE_RE.test(txt)) {
      score += 14;
      reasons.push("契合利落通勤/正式场合");
    } else if (!formalScene && CASUAL_SHOE_RE.test(txt)) {
      score += 12;
      reasons.push("契合轻松休闲节奏");
    }
  } else if (kind === "bag") {
    if (formalScene && FORMAL_BAG_RE.test(txt)) {
      score += 14;
      reasons.push("契合通勤/正式容量与质感");
    } else if (!formalScene && CASUAL_BAG_RE.test(txt)) {
      score += 12;
      reasons.push("轻便随性好背");
    }
  }

  return {
    item: candidate,
    score: Math.max(0, Math.min(100, score)),
    reason: reasons[0] || "配色协调"
  };
}

function recommendFootwearAndBag(outfitItems, wardrobeItems, options) {
  const outfit = Array.isArray(outfitItems) ? outfitItems.filter(Boolean) : [];
  const wardrobe = Array.isArray(wardrobeItems) ? wardrobeItems.filter(Boolean) : [];
  if (!outfit.length || !wardrobe.length) {
    return {
      recommendedShoe: null,
      recommendedBag: null,
      score: 0,
      tipText: "",
      reasons: []
    };
  }

  const opts = options && typeof options === "object" ? options : {};
  const scene = String(opts.scene || "commute").toLowerCase();
  const rainy = isRainyWeather(opts.weather);
  const outfitIds = new Set(outfit.map((x) => String(x.id || "")).filter(Boolean));
  const outfitColors = Array.from(new Set(outfit.map(extractColorToken).filter(Boolean)));
  const context = { scene, rainy, outfitColors };

  const available = wardrobe.filter((item) => {
    if (!item || item.sold || item.laundryStatus === "washing") return false;
    if (item.id && outfitIds.has(String(item.id))) return false;
    return true;
  });

  const shoes = available
    .filter(isShoeItem)
    .map((item) => scoreCandidate(item, context, "shoe"))
    .sort((a, b) => b.score - a.score);

  const bags = available
    .filter(isBagItem)
    .map((item) => scoreCandidate(item, context, "bag"))
    .sort((a, b) => b.score - a.score);

  const bestShoe = shoes[0] || null;
  const bestBag = bags[0] || null;
  if (!bestShoe && !bestBag) {
    return {
      recommendedShoe: null,
      recommendedBag: null,
      score: 0,
      tipText: "",
      reasons: []
    };
  }

  const parts = [];
  const reasons = [];
  if (bestShoe) {
    parts.push(`鞋履选「${bestShoe.item.title || bestShoe.item.subCategory || "推荐鞋款"}」`);
    reasons.push(bestShoe.reason);
  }
  if (bestBag) {
    parts.push(`包袋搭「${bestBag.item.title || bestBag.item.subCategory || "推荐包款"}」`);
    reasons.push(bestBag.reason);
  }

  const avgScore = bestShoe && bestBag
    ? Math.round((bestShoe.score + bestBag.score) / 2)
    : (bestShoe ? bestShoe.score : bestBag.score);

  return {
    recommendedShoe: bestShoe ? { id: bestShoe.item.id || "", title: bestShoe.item.title || "", score: bestShoe.score, reason: bestShoe.reason } : null,
    recommendedBag: bestBag ? { id: bestBag.item.id || "", title: bestBag.item.title || "", score: bestBag.score, reason: bestBag.reason } : null,
    score: avgScore,
    tipText: `鞋包呼应：${parts.join("，")}（${reasons[0]}）`,
    reasons
  };
}

module.exports = {
  recommendFootwearAndBag
};
