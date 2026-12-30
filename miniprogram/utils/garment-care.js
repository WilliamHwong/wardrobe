// Pure garment fabric care advisor & laundry basket state engine.
"use strict";

const CARE_PROFILES = [
  {
    id: "silk",
    keywords: ["真丝", "桑蚕丝", "丝绸", "silk", "缎面"],
    careType: "hand_wash",
    careLabel: "冷水手洗 / 干洗",
    recommendedWears: 2,
    tip: "避免揉搓与暴晒，使用中性真丝专用洗剂阴干"
  },
  {
    id: "wool",
    keywords: ["羊毛", "羊绒", "羊驼", "毛呢", "wool", "cashmere"],
    careType: "dry_clean",
    careLabel: "建议干洗",
    recommendedWears: 5,
    tip: "穿着后通风散味，换季前专业干洗并平铺防虫收纳"
  },
  {
    id: "down",
    keywords: ["羽绒", "鹅绒", "鸭绒", "down"],
    careType: "dry_clean",
    careLabel: "局部擦拭 / 专业洗护",
    recommendedWears: 10,
    tip: "减少机洗频率以保护蓬松度，轻度污渍用湿巾局部清洁"
  },
  {
    id: "denim",
    keywords: ["牛仔", "丹宁", "denim"],
    careType: "cold_wash",
    careLabel: "翻面冷水轻洗",
    recommendedWears: 6,
    tip: "反面冷水洗涤并避免烘干，减少褪色与版型变形"
  },
  {
    id: "leather",
    keywords: ["真皮", "皮衣", "麂皮", "leather", "suede"],
    careType: "dry_clean",
    careLabel: "专业皮具护理",
    recommendedWears: 12,
    tip: "不可水洗，定期涂抹皮具护理油并远离潮湿环境"
  },
  {
    id: "linen",
    keywords: ["亚麻", "苎麻", "linen"],
    careType: "gentle_wash",
    careLabel: "轻柔机洗 / 低温熨烫",
    recommendedWears: 2,
    tip: "套洗衣袋轻柔模式洗涤，半干时蒸汽熨烫更平整"
  }
];

const DEFAULT_CARE_PROFILE = {
  id: "standard",
  careType: "gentle_wash",
  careLabel: "常规温和机洗",
  recommendedWears: 3,
  tip: "深浅色分洗，套洗衣袋可延长面料寿命"
};

function inferCareProfile(item) {
  const source = item && typeof item === "object" ? item : {};
  const haystack = [
    source.material,
    source.fabric,
    source.title,
    source.name,
    source.subCategory,
    source.category
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (let i = 0; i < CARE_PROFILES.length; i += 1) {
    const profile = CARE_PROFILES[i];
    if (profile.keywords.some((kw) => haystack.includes(kw.toLowerCase()))) {
      return {
        id: profile.id,
        careType: profile.careType,
        careLabel: profile.careLabel,
        recommendedWears: profile.recommendedWears,
        tip: profile.tip
      };
    }
  }

  const isCloseFit = /t恤|背心|打底|衬衫|运动|polo|shirt|tee/i.test(haystack);
  if (isCloseFit) {
    return Object.assign({}, DEFAULT_CARE_PROFILE, {
      id: "close_fit",
      recommendedWears: 1,
      tip: "贴身或易出汗单品建议每次穿着后及时清洗"
    });
  }

  const isOuterwear = source.category === "outerwear" || /外套|风衣|大衣|西装|夹克/i.test(haystack);
  if (isOuterwear) {
    return Object.assign({}, DEFAULT_CARE_PROFILE, {
      id: "outerwear",
      recommendedWears: 6,
      tip: "外套类单品穿后挂起通风，减少频繁水洗"
    });
  }

  return Object.assign({}, DEFAULT_CARE_PROFILE);
}

function evaluateGarmentCareStatus(item) {
  const source = item && typeof item === "object" ? item : {};
  const careProfile = inferCareProfile(source);
  const inLaundry = Boolean(source.inLaundry);
  const wearsSinceWash = Math.max(
    0,
    Math.floor(
      Number(
        source.wearsSinceWash !== undefined && source.wearsSinceWash !== null
          ? source.wearsSinceWash
          : source.wearCount || 0
      ) || 0
    )
  );

  let status = "ready";
  let badgeText = "状态良好";
  if (inLaundry) {
    status = "in_laundry";
    badgeText = "清洗中";
  } else if (wearsSinceWash >= careProfile.recommendedWears) {
    status = "needs_wash";
    badgeText = careProfile.careType === "dry_clean" ? "建议送洗" : "待清洗";
  }

  return {
    id: String(source.id || "").trim(),
    title: String(source.title || source.name || "未命名单品").trim(),
    status,
    badgeText,
    wearsSinceWash,
    recommendedWears: careProfile.recommendedWears,
    careProfile
  };
}

function toggleLaundryState(item, nextInLaundry, nowIso) {
  const source = item && typeof item === "object" ? item : {};
  const iso = String(nowIso || new Date().toISOString());
  if (nextInLaundry) {
    return Object.assign({}, source, {
      inLaundry: true,
      laundryUpdatedAt: iso
    });
  }
  return Object.assign({}, source, {
    inLaundry: false,
    wearsSinceWash: 0,
    lastWashedAt: iso,
    laundryUpdatedAt: iso
  });
}

function buildCareSummary(items) {
  const list = (Array.isArray(items) ? items : []).filter((item) => item && !item.sold);
  const laundryItems = [];
  const attentionItems = [];
  let readyCount = 0;
  let dryCleanCount = 0;

  list.forEach((item) => {
    const info = evaluateGarmentCareStatus(item);
    if (info.careProfile.careType === "dry_clean") dryCleanCount += 1;
    if (info.status === "in_laundry") {
      laundryItems.push(info);
    } else if (info.status === "needs_wash") {
      attentionItems.push(info);
    } else {
      readyCount += 1;
    }
  });

  return {
    totalCount: list.length,
    readyCount,
    needsWashCount: attentionItems.length,
    inLaundryCount: laundryItems.length,
    dryCleanCount,
    laundryItems,
    attentionItems
  };
}

module.exports = {
  CARE_PROFILES,
  inferCareProfile,
  evaluateGarmentCareStatus,
  toggleLaundryState,
  buildCareSummary
};
