// Pure occasion dress-code & etiquette checker (interview, business, wedding guest, outdoor, smart casual).
"use strict";

const DRESS_CODES = {
  interview: { id: "interview", label: "面试职场", avoidColors: ["荧光绿", "亮橙", "荧光黄"], preferStructured: true },
  business_formal: { id: "business_formal", label: "商务正式", avoidColors: ["荧光绿", "荧光黄", "亮粉"], preferStructured: true },
  wedding_guest: { id: "wedding_guest", label: "婚礼宾客", avoidColors: ["纯白", "白色"], preferStructured: false },
  outdoor_hike: { id: "outdoor_hike", label: "轻户外运动", avoidColors: [], preferStructured: false },
  smart_casual: { id: "smart_casual", label: "日常轻通勤", avoidColors: [], preferStructured: false }
};

function mapSceneToDressCode(sceneId) {
  const s = String(sceneId || "").trim().toLowerCase();
  if (s === "commute") return "smart_casual";
  if (s === "sport") return "outdoor_hike";
  if (s === "date") return "smart_casual";
  return DRESS_CODES[s] ? s : "smart_casual";
}

function getItemText(item) {
  return [
    item && item.title,
    item && item.name,
    item && item.subCategory,
    Array.isArray(item && item.colors) ? item.colors.join(" ") : (item && item.colors),
    Array.isArray(item && item.styles) ? item.styles.join(" ") : (item && item.styles)
  ]
    .filter(Boolean)
    .join(" ");
}

function evaluateDressCode(items, occasionId = "smart_casual") {
  const codeId = mapSceneToDressCode(occasionId);
  const rule = DRESS_CODES[codeId] || DRESS_CODES.smart_casual;
  const list = (Array.isArray(items) ? items : []).filter((i) => i && typeof i === "object");
  const warnings = [];
  const highlights = [];

  if (!list.length) {
    return {
      occasionId: rule.id,
      occasionLabel: rule.label,
      passed: true,
      warnings: [],
      highlights: [],
      tipText: `${rule.label}：选好单品后自动核验场合着装礼仪`
    };
  }

  const allText = list.map(getItemText).join(" ");

  if (rule.id === "wedding_guest") {
    const hasWhiteDress = list.some(
      (i) => i.category === "dresses" && /白|象牙白|纯白/.test(getItemText(i))
    );
    if (hasWhiteDress) {
      warnings.push("婚礼宾客建议避开纯白连衣裙，改选香槟/莫兰迪/浅粉更得体");
    } else {
      highlights.push("配色温和得体，不与新娘礼服撞色");
    }
  }

  if (rule.id === "interview" || rule.id === "business_formal") {
    if (rule.avoidColors.some((c) => allText.includes(c))) {
      warnings.push(`${rule.label}建议减少高饱和荧光色，保持沉稳干练气质`);
    }
    if (/拖鞋|人字拖|凉拖|背心|破洞/.test(allText)) {
      warnings.push(`${rule.label}建议避免过于随性的拖鞋/破洞/背心单品`);
    }
    if (/衬衫|西装|西裤|风衣|乐福/.test(allText)) {
      highlights.push("利落版型单品提升了专业可信度");
    }
  }

  if (rule.id === "outdoor_hike") {
    if (/高跟鞋|细跟|真丝|羊绒/.test(allText)) {
      warnings.push("户外出行建议换成舒适运动鞋与耐造透气面料");
    } else {
      highlights.push("单品轻便舒适，适合长时间步行与活动");
    }
  }

  if (rule.id === "smart_casual" && !warnings.length) {
    highlights.push("松弛度与得体感平衡，适配全天通勤与社交");
  }

  const passed = warnings.length === 0;
  const tipText = warnings.length
    ? `${rule.label}礼仪提醒：${warnings[0]}`
    : `${rule.label}得体认证：${highlights[0] || "整体风格与场合非常契合"}`;

  return {
    occasionId: rule.id,
    occasionLabel: rule.label,
    passed,
    warnings,
    highlights,
    tipText
  };
}

module.exports = {
  DRESS_CODES,
  mapSceneToDressCode,
  evaluateDressCode
};
