// Pure helpers for Wardrobe batch operations, color-palette filtering, and duplicate/similar item detection.
"use strict";

const COLOR_PALETTE_GROUPS = [
  { id: "all", label: "全部色系", swatch: "var(--accent, #74575b)", keywords: [] },
  {
    id: "neutral",
    label: "黑白灰",
    swatch: "#4a4a4a",
    keywords: ["纯白", "炭黑", "深灰", "浅灰", "黑", "白", "灰", "炭", "银", "墨", "black", "white", "gray", "grey", "charcoal"]
  },
  {
    id: "earth",
    label: "米咖棕",
    swatch: "#b68c67",
    keywords: ["米白", "奶白", "杏白", "燕麦", "奶油", "卡其", "焦糖", "米", "咖", "棕", "驼", "杏", "沙", "beige", "khaki", "brown", "camel", "cream"]
  },
  {
    id: "blue",
    label: "蓝色系",
    swatch: "#4d749c",
    keywords: ["藏青", "丹宁", "牛仔", "湖蓝", "雾蓝", "天蓝", "蓝", "靛", "blue", "navy", "denim"]
  },
  {
    id: "green",
    label: "绿色系",
    swatch: "#5a7d65",
    keywords: ["军绿", "橄榄", "抹茶", "薄荷", "墨绿", "松绿", "绿", "green", "olive", "sage", "mint"]
  },
  {
    id: "warm",
    label: "暖红粉",
    swatch: "#b86b77",
    keywords: ["酒红", "珊瑚", "砖红", "红", "粉", "玫", "橘", "橙", "桃", "red", "pink", "coral", "orange", "burgundy"]
  },
  {
    id: "bright",
    label: "黄紫彩",
    swatch: "#8e73a8",
    keywords: ["姜黄", "鹅黄", "薰衣草", "香芋", "碎花", "格纹", "条纹", "黄", "紫", "yellow", "purple", "lavender", "violet"]
  }
];

const PALETTE_MATCH_ORDER = ["earth", "blue", "green", "warm", "bright", "neutral"];

function extractColorFields(item) {
  if (!item || typeof item !== "object") return { primary: "", fallback: "" };
  const primary = (Array.isArray(item.colors) ? item.colors.join(" ") : String(item.color || "")).toLowerCase();
  const fallback = String(item.title || item.name || "").toLowerCase();
  return { primary, fallback };
}

function findGroupInText(text) {
  if (!text || !text.trim()) return "";
  // Prefer specific multi-character color compounds first, then ordered palette families.
  for (let i = 0; i < PALETTE_MATCH_ORDER.length; i += 1) {
    const group = COLOR_PALETTE_GROUPS.find((g) => g.id === PALETTE_MATCH_ORDER[i]);
    if (group && group.keywords.some((kw) => kw.length >= 2 && text.includes(kw))) {
      return group.id;
    }
  }
  for (let i = 0; i < PALETTE_MATCH_ORDER.length; i += 1) {
    const group = COLOR_PALETTE_GROUPS.find((g) => g.id === PALETTE_MATCH_ORDER[i]);
    if (group && group.keywords.some((kw) => text.includes(kw))) {
      return group.id;
    }
  }
  return "";
}

function resolveColorPaletteId(item) {
  const { primary, fallback } = extractColorFields(item);
  return findGroupInText(primary) || findGroupInText(fallback);
}

function matchColorPalette(item, paletteId) {
  const target = String(paletteId || "all").trim().toLowerCase();
  if (!target || target === "all") return true;
  const resolved = resolveColorPaletteId(item);
  if (resolved) return resolved === target;
  const group = COLOR_PALETTE_GROUPS.find((g) => g.id === target);
  if (!group) return true;
  const { primary, fallback } = extractColorFields(item);
  const combined = `${primary} ${fallback}`;
  return group.keywords.some((kw) => combined.includes(kw));
}

function normalizeIdSet(selectedIds) {
  const set = new Set();
  if (Array.isArray(selectedIds)) {
    selectedIds.forEach((id) => {
      const s = String(id || "").trim();
      if (s) set.add(s);
    });
  } else if (selectedIds && typeof selectedIds === "object") {
    Object.keys(selectedIds).forEach((k) => {
      if (selectedIds[k]) set.add(String(k).trim());
    });
  }
  return set;
}

function applyBatchSeasonTag(items, selectedIds, seasonLabel, nowIso) {
  const idSet = normalizeIdSet(selectedIds);
  const tag = String(seasonLabel || "").trim();
  const ts = nowIso || new Date().toISOString();
  if (!idSet.size || !tag) {
    return { items: Array.isArray(items) ? items.slice() : [], updatedCount: 0 };
  }

  let updatedCount = 0;
  const nextItems = (Array.isArray(items) ? items : []).map((item) => {
    if (!item || !idSet.has(String(item.id || "").trim())) return item;
    const prevSeasons = Array.isArray(item.season)
      ? item.season.slice()
      : Array.isArray(item.seasons)
        ? item.seasons.slice()
        : [];
    if (!prevSeasons.includes(tag)) {
      prevSeasons.push(tag);
    }
    updatedCount += 1;
    return Object.assign({}, item, {
      season: prevSeasons,
      seasons: prevSeasons.slice(),
      updatedAt: ts
    });
  });

  return { items: nextItems, updatedCount };
}

function applyBatchIdleFlag(items, selectedIds, isIdle, nowIso) {
  const idSet = normalizeIdSet(selectedIds);
  const ts = nowIso || new Date().toISOString();
  if (!idSet.size) {
    return { items: Array.isArray(items) ? items.slice() : [], updatedCount: 0 };
  }

  let updatedCount = 0;
  const nextItems = (Array.isArray(items) ? items : []).map((item) => {
    if (!item || !idSet.has(String(item.id || "").trim())) return item;
    updatedCount += 1;
    return Object.assign({}, item, {
      isIdle: Boolean(isIdle),
      updatedAt: ts
    });
  });

  return { items: nextItems, updatedCount };
}

function applyBatchDelete(items, favorites, selectedIds) {
  const idSet = normalizeIdSet(selectedIds);
  const list = Array.isArray(items) ? items : [];
  const favs = Array.isArray(favorites) ? favorites : [];
  if (!idSet.size) {
    return { items: list.slice(), favorites: favs.slice(), removedCount: 0 };
  }

  const nextItems = list.filter((item) => !item || !idSet.has(String(item.id || "").trim()));
  const nextFavorites = favs.filter((id) => !idSet.has(String(id || "").trim()));
  return {
    items: nextItems,
    favorites: nextFavorites,
    removedCount: list.length - nextItems.length
  };
}

function tokenizeGarmentTitle(text) {
  const clean = String(text || "")
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-z0-9]/g, " ");
  const tokens = new Set();
  clean.split(/\s+/).forEach((part) => {
    if (!part) return;
    if (/^[a-z0-9]+$/.test(part)) {
      if (part.length >= 2) tokens.add(part);
      return;
    }
    for (let i = 0; i < part.length - 1; i += 1) {
      tokens.add(part.slice(i, i + 2));
    }
  });
  return tokens;
}

function findSimilarWardrobeItems(existingItems, candidate, options) {
  const opts = options || {};
  const maxResults = Math.max(1, Number(opts.limit || 3));
  if (!candidate || typeof candidate !== "object") {
    return { matches: [], summary: "" };
  }

  const candId = String(candidate.id || "").trim();
  const candCategory = String(candidate.category || "").trim().toLowerCase();
  const candTitle = String(candidate.title || candidate.name || "").trim();
  const candPalette = resolveColorPaletteId(candidate);
  const candSub = String(candidate.subCategory || "").trim().toLowerCase();
  const candTokens = tokenizeGarmentTitle(candTitle);

  if (!candCategory && !candTitle) {
    return { matches: [], summary: "" };
  }

  const scored = [];
  (Array.isArray(existingItems) ? existingItems : []).forEach((item) => {
    if (!item || typeof item !== "object") return;
    const itemId = String(item.id || "").trim();
    if (candId && itemId === candId) return;

    const itemCategory = String(item.category || "").trim().toLowerCase();
    if (candCategory && itemCategory && candCategory !== itemCategory) return;

    let score = 0;
    const itemPalette = resolveColorPaletteId(item);
    if (candPalette && itemPalette && candPalette === itemPalette) {
      score += 2;
    }

    const itemSub = String(item.subCategory || "").trim().toLowerCase();
    if (candSub && itemSub && candSub === itemSub) {
      score += 3;
    }

    const itemTokens = tokenizeGarmentTitle(item.title || item.name || "");
    let overlap = 0;
    candTokens.forEach((tok) => {
      if (itemTokens.has(tok)) overlap += 1;
    });
    if (overlap >= 2) {
      score += 3;
    } else if (overlap === 1) {
      score += 1;
    }

    if (score >= 3) {
      scored.push({
        id: itemId,
        title: String(item.title || item.name || "未命名单品").trim(),
        score
      });
    }
  });

  scored.sort((a, b) => b.score - a.score);
  const matches = scored.slice(0, maxResults);
  if (!matches.length) {
    return { matches: [], summary: "" };
  }

  const sampleNames = matches.slice(0, 2).map((m) => `「${m.title}」`).join("、");
  return {
    matches,
    summary: `衣橱已有 ${scored.length} 件相似单品（如 ${sampleNames}），可留意避免重复入手`
  };
}

module.exports = {
  COLOR_PALETTE_GROUPS,
  resolveColorPaletteId,
  matchColorPalette,
  applyBatchSeasonTag,
  applyBatchIdleFlag,
  applyBatchDelete,
  findSimilarWardrobeItems
};
