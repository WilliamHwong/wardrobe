// Pure offline e-commerce order / shopping-list text parser for ultra-fast wardrobe cold-start onboarding.
"use strict";

const MARKETING_PATTERNS = [
  /【[^】]{1,24}】/g,
  /\[[^\]]{1,24}\]/g,
  /（[^）]{0,10}(包邮|秒发|现货|官方|正品|预售|旗舰)[^）]{0,10}）/g,
  /(202[0-9]|20[1-9][0-9])年?(春|夏|秋|冬|春夏|秋冬|早春|早秋)?(新款|新品|爆款|热卖|限定)/g,
  /(包邮|顺丰包邮|限时立减|满减|官方旗舰店|专柜正品|现货秒发|拍一发二|百亿补贴|主播推荐|同款|断码清仓|亏本冲量)/g
];

const CATEGORY_RULES = [
  { id: "dresses", label: "连衣裙", keywords: ["连衣裙", "吊带裙", "长裙", "茶歇裙", "衬衫裙", "针织裙", "dress"] },
  { id: "outerwear", label: "外套", keywords: ["外套", "风衣", "大衣", "羽绒", "西装", "西服", "夹克", "开衫", "冲锋衣", "皮衣", "棉服", "马甲", "coat", "jacket", "blazer"] },
  { id: "bottoms", label: "下装", keywords: ["牛仔裤", "西裤", "阔腿裤", "休闲裤", "工装裤", "短裤", "半身裙", "百褶裙", "A字裙", "伞裙", "长裤", "卫裤", "裤子", "pants", "jeans", "skirt"] },
  { id: "shoes", label: "鞋履", keywords: ["运动鞋", "老爹鞋", "小白鞋", "乐福鞋", "玛丽珍", "靴子", "短靴", "长靴", "高跟鞋", "凉鞋", "帆布鞋", "德训鞋", "板鞋", "单鞋", "鞋", "sneaker", "boots"] },
  { id: "bags", label: "包袋", keywords: ["托特包", "腋下包", "斜挎包", "单肩包", "双肩包", "水桶包", "链条包", "手提包", "帆布包", "背包", "包", "bag", "tote"] },
  { id: "accessories", label: "配饰", keywords: ["围巾", "丝巾", "帽子", "棒球帽", "贝雷帽", "渔夫帽", "腰带", "皮带", "墨镜", "太阳镜", "项链", "耳环", "手表", "发箍", "领带"] },
  { id: "tops", label: "上衣", keywords: ["衬衫", "衬衣", "T恤", "t恤", "短袖", "长袖", "卫衣", "毛衣", "针织衫", "打底衫", "背心", "吊带", "POLO", "polo", "雪纺衫", "上衣", "shirt", "tee", "sweater"] }
];

const COLOR_RULES = [
  { label: "白色", keywords: ["纯白", "乳白", "象牙白", "奶白", "白色", "白"] },
  { label: "黑色", keywords: ["炭黑", "曜石黑", "墨黑", "黑色", "黑"] },
  { label: "米色", keywords: ["米白", "燕麦", "杏色", "奶油", "米色", "亚麻色"] },
  { label: "灰色", keywords: ["浅灰", "深灰", "烟灰", "麻灰", "银灰", "灰色", "灰"] },
  { label: "藏青", keywords: ["藏青", "藏蓝", "深蓝", "海魂蓝", "海军蓝", "navy"] },
  { label: "蓝色", keywords: ["雾霾蓝", "天蓝", "浅蓝", "牛仔蓝", "水洗蓝", "蓝色", "蓝"] },
  { label: "卡其", keywords: ["卡其", "沙色", "驼色", "奶茶", "khaki"] },
  { label: "棕色", keywords: ["焦糖", "可可", "咖啡", "美拉德", "栗棕", "深棕", "棕色", "棕"] },
  { label: "红色", keywords: ["酒红", "勃艮第", "正红", "砖红", "枣红", "红色", "红"] },
  { label: "粉色", keywords: ["樱花粉", "干枯玫瑰", "浅粉", "藕粉", "粉色", "粉"] },
  { label: "绿色", keywords: ["鼠尾草", "抹茶", "军绿", "牛油果", "橄榄绿", "墨绿", "绿色", "绿"] },
  { label: "黄色", keywords: ["姜黄", "鹅黄", "柠檬黄", "奶油黄", "黄色", "黄"] },
  { label: "紫色", keywords: ["香芋紫", "莫兰迪紫", "薰衣草", "紫色", "紫"] }
];

const MATERIAL_KEYWORDS = [
  "桑蚕丝", "真丝", "羊绒", "羊毛", "毛呢", "羽绒", "鹅绒", "亚麻", "牛仔", "丹宁", "纯棉", "全棉", "棉麻", "针织", "雪纺", "醋酸", "灯芯绒", "真皮", "麂皮"
];

function extractPriceFromLine(raw) {
  const text = String(raw || "");
  const matched =
    text.match(/(?:¥|￥|RMB\s*|CNY\s*)(\d+(?:\.\d{1,2})?)/i) ||
    text.match(/(\d+(?:\.\d{1,2})?)\s*元/);
  if (!matched) return "";
  const num = Number(matched[1]);
  if (!Number.isFinite(num) || num <= 0 || num > 999999) return "";
  return String(Math.round(num * 100) / 100);
}

function cleanEcommerceTitle(raw) {
  let text = String(raw || "").replace(/[\t\r]+/g, " ");
  // Remove leading list bullets / numbering like "1. " or "- "
  text = text.replace(/^\s*(?:\d+[.)、]|[•\-*])\s*/, "");
  // Strip price expressions before title cleanup
  text = text
    .replace(/(?:¥|￥|RMB\s*|CNY\s*)\d+(?:\.\d{1,2})?/gi, " ")
    .replace(/\d+(?:\.\d{1,2})?\s*元/g, " ")
    .replace(/x\s*\d+\s*件?/gi, " ");

  MARKETING_PATTERNS.forEach((pattern) => {
    text = text.replace(pattern, " ");
  });

  text = text
    .replace(/[|/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return text.slice(0, 28);
}

function inferCategoryFromTitle(title) {
  const text = String(title || "").toLowerCase();
  for (let i = 0; i < CATEGORY_RULES.length; i += 1) {
    const rule = CATEGORY_RULES[i];
    if (rule.keywords.some((kw) => text.includes(kw.toLowerCase()))) {
      return { id: rule.id, label: rule.label };
    }
  }
  return { id: "tops", label: "上衣" };
}

function inferColorsFromTitle(title) {
  const text = String(title || "");
  const found = [];
  for (let i = 0; i < COLOR_RULES.length; i += 1) {
    const rule = COLOR_RULES[i];
    if (rule.keywords.some((kw) => text.toLowerCase().includes(kw.toLowerCase()))) {
      if (!found.includes(rule.label)) found.push(rule.label);
    }
    if (found.length >= 2) break;
  }
  return found;
}

function inferSeasonsFromTitle(title) {
  const text = String(title || "");
  if (/羽绒|鹅绒|鸭绒|加绒|棉服|毛呢大衣|羊绒大衣|厚款/.test(text)) return ["冬"];
  if (/短袖|背心|吊带|凉鞋|短裤|雪纺|真丝|桑蚕丝|亚麻|薄款/.test(text)) return ["夏"];
  if (/风衣|西装|西服|针织|毛衣|卫衣|开衫|长袖|牛仔外套|夹克/.test(text)) return ["春", "秋"];
  if (/牛仔裤|小白鞋|托特包|斜挎包|运动鞋|皮带|腰带|帆布/.test(text)) return ["春", "夏", "秋", "冬"];
  return ["春", "秋"];
}

function inferMaterialFromTitle(title) {
  const text = String(title || "");
  for (let i = 0; i < MATERIAL_KEYWORDS.length; i += 1) {
    if (text.includes(MATERIAL_KEYWORDS[i])) return MATERIAL_KEYWORDS[i];
  }
  return "";
}

function normalizeDedupKey(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[\s\-_·.,，。!?！？()（）【】[\]]+/g, "");
}

function parseOrderTextToDrafts(rawText, existingItems = [], options = {}) {
  const maxItems = Math.min(50, Math.max(1, Number(options.maxItems) || 30));
  const lines = String(rawText || "")
    .split(/\r?\n|；|;/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 2);

  const seen = new Set();
  (Array.isArray(existingItems) ? existingItems : []).forEach((item) => {
    const key = normalizeDedupKey(item && (item.title || item.name));
    if (key) seen.add(key);
  });

  const drafts = [];
  let skippedCount = 0;

  for (let i = 0; i < lines.length && drafts.length < maxItems; i += 1) {
    const line = lines[i];
    // Skip obvious order metadata lines like "订单号：123456" or "实付款 ¥200"
    if (/^(订单号|订单编号|实付款|合计|运费|收货人|物流|快递单号|下单时间)[:：\s]/.test(line)) {
      continue;
    }
    const title = cleanEcommerceTitle(line);
    if (!title || title.length < 2) continue;

    const dedupKey = normalizeDedupKey(title);
    if (!dedupKey || seen.has(dedupKey)) {
      skippedCount += 1;
      continue;
    }
    seen.add(dedupKey);

    const category = inferCategoryFromTitle(title);
    const colors = inferColorsFromTitle(title);
    const seasons = inferSeasonsFromTitle(title);
    const material = inferMaterialFromTitle(title);
    const purchasePrice = extractPriceFromLine(line);

    drafts.push({
      id: `order-${Date.now()}-${i + 1}`,
      title,
      category: category.id,
      categoryLabel: category.label,
      colors,
      season: seasons,
      material,
      purchasePrice,
      wearCount: 0,
      source: "order-import"
    });
  }

  return {
    ok: drafts.length > 0,
    drafts,
    skippedCount,
    rawLineCount: lines.length
  };
}

module.exports = {
  cleanEcommerceTitle,
  extractPriceFromLine,
  inferCategoryFromTitle,
  inferColorsFromTitle,
  inferSeasonsFromTitle,
  inferMaterialFromTitle,
  parseOrderTextToDrafts
};
