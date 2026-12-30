// Pure 750x1200 magazine-style OOTD share poster layout generator (theme-aware across all 14 skins).
"use strict";

const { getTheme } = require("../themes");

const POSTER_WIDTH = 750;
const POSTER_HEIGHT = 1200;

function computeItemSlots(itemCount) {
  const count = Math.max(0, Math.min(4, Number(itemCount) || 0));
  const areaX = 64;
  const areaY = 264;
  const areaW = POSTER_WIDTH - 128; // 622
  const areaH = 610;
  const gap = 20;

  if (count <= 1) {
    return [{ x: areaX, y: areaY, w: areaW, h: areaH }];
  }
  if (count === 2) {
    const colW = Math.floor((areaW - gap) / 2);
    return [
      { x: areaX, y: areaY, w: colW, h: areaH },
      { x: areaX + colW + gap, y: areaY, w: colW, h: areaH }
    ];
  }
  if (count === 3) {
    const leftW = Math.floor((areaW - gap) * 0.56);
    const rightW = areaW - gap - leftW;
    const halfH = Math.floor((areaH - gap) / 2);
    return [
      { x: areaX, y: areaY, w: leftW, h: areaH },
      { x: areaX + leftW + gap, y: areaY, w: rightW, h: halfH },
      { x: areaX + leftW + gap, y: areaY + halfH + gap, w: rightW, h: halfH }
    ];
  }
  const cellW = Math.floor((areaW - gap) / 2);
  const cellH = Math.floor((areaH - gap) / 2);
  return [
    { x: areaX, y: areaY, w: cellW, h: cellH },
    { x: areaX + cellW + gap, y: areaY, w: cellW, h: cellH },
    { x: areaX, y: areaY + cellH + gap, w: cellW, h: cellH },
    { x: areaX + cellW + gap, y: areaY + cellH + gap, w: cellW, h: cellH }
  ];
}

function buildOotdPosterSpec(input) {
  const src = input && typeof input === "object" ? input : {};
  const theme = getTheme(src.themeId || "cream");
  const tokens = (theme && theme.tokens) || {};
  const rawItems = (Array.isArray(src.items) ? src.items : []).filter(Boolean).slice(0, 4);
  const slotBoxes = computeItemSlots(rawItems.length);

  const items = rawItems.map((item, idx) => ({
    id: String(item.id || `slot-${idx}`),
    title: String(item.title || item.name || "衣橱单品").trim().slice(0, 14),
    image: String(item.displayImage || item.cutoutImage || item.processedImage || item.image || "").trim(),
    box: slotBoxes[idx]
  }));

  const city = String(src.city || "今日").trim();
  const weather = String(src.weatherText || "").trim();
  const temp = String(src.tempText || "").trim();
  const weatherLine = [city, weather, temp].filter(Boolean).join(" · ");

  return {
    width: POSTER_WIDTH,
    height: POSTER_HEIGHT,
    themeId: theme.id,
    themeName: theme.name,
    palette: {
      bg: tokens["--bg-page"] || "#f7f1ec",
      card: tokens["--bg-card-soft"] || "#f4ece6",
      pill: tokens["--bg-pill-active"] || "#e9d8d0",
      textPrimary: tokens["--text-primary"] || "#57453c",
      textSecondary: tokens["--text-secondary"] || "#968379",
      accent: tokens["--accent"] || "#74575b",
      accentText: tokens["--accent-text"] || "#ffffff",
      border: tokens["--border-color"] || "#eae0d8"
    },
    header: {
      kicker: String(src.dateLabel || "DAILY OOTD").trim(),
      title: String(src.lookName || "今日灵感穿搭").trim().slice(0, 22),
      subtitle: weatherLine || "AI 私人衣橱推荐",
      sceneBadge: String(src.sceneLabel || "日常通勤").trim().slice(0, 10)
    },
    items,
    scoreLine: [String(src.scoreText || "").trim(), String(src.harmonyText || "").trim()].filter(Boolean).join(" · "),
    footer: {
      brand: String(src.brandTitle || "AI 衣橱 · 私人穿搭志").trim(),
      hint: String(src.footerHint || "长按保存或转发给好友").trim()
    }
  };
}

module.exports = {
  POSTER_WIDTH,
  POSTER_HEIGHT,
  computeItemSlots,
  buildOotdPosterSpec
};
