// Pure Canvas 2D renderer for OOTD magazine posters (works with Mini Program Canvas 2D & mock contexts).
"use strict";

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderOotdPosterToContext(ctx, spec, imageMap) {
  if (!ctx || !spec || !spec.palette) {
    throw new Error("INVALID_POSTER_RENDER_INPUT");
  }
  const p = spec.palette;
  const imgs = imageMap && typeof imageMap === "object" ? imageMap : {};

  // 1. Background fill
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, spec.width, spec.height);

  // 2. Outer editorial frame
  drawRoundedRectPath(ctx, 36, 36, spec.width - 72, spec.height - 72, 36);
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3. Header kicker & scene pill
  ctx.fillStyle = p.textSecondary;
  ctx.font = "600 24px sans-serif";
  ctx.fillText(spec.header.kicker, 64, 108);

  drawRoundedRectPath(ctx, spec.width - 216, 76, 152, 46, 23);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.fillStyle = p.accentText;
  ctx.font = "700 22px sans-serif";
  ctx.fillText(spec.header.sceneBadge, spec.width - 190, 106);

  // 4. Look title & weather subtitle
  ctx.fillStyle = p.textPrimary;
  ctx.font = "700 44px sans-serif";
  ctx.fillText(spec.header.title, 64, 174);

  ctx.fillStyle = p.textSecondary;
  ctx.font = "400 24px sans-serif";
  ctx.fillText(spec.header.subtitle, 64, 218);

  // 5. Garment cards
  let drawnImages = 0;
  (spec.items || []).forEach((item) => {
    const b = item.box;
    if (!b) return;
    drawRoundedRectPath(ctx, b.x, b.y, b.w, b.h, 24);
    ctx.fillStyle = p.card;
    ctx.fill();

    const imgObj = imgs[item.id] || imgs[item.image] || null;
    if (imgObj && typeof ctx.drawImage === "function") {
      const pad = 16;
      const imgH = Math.max(40, b.h - 68);
      ctx.drawImage(imgObj, b.x + pad, b.y + pad, b.w - pad * 2, imgH);
      drawnImages += 1;
    }

    ctx.fillStyle = p.textPrimary;
    ctx.font = "600 22px sans-serif";
    ctx.fillText(item.title, b.x + 18, b.y + b.h - 22);
  });

  // 6. Score & harmony ribbon
  if (spec.scoreLine) {
    drawRoundedRectPath(ctx, 64, 916, spec.width - 128, 72, 20);
    ctx.fillStyle = p.pill;
    ctx.fill();
    ctx.fillStyle = p.textPrimary;
    ctx.font = "700 26px sans-serif";
    ctx.fillText(spec.scoreLine, 92, 962);
  }

  // 7. Brand footer
  ctx.fillStyle = p.textPrimary;
  ctx.font = "700 28px sans-serif";
  ctx.fillText(spec.footer.brand, 64, 1068);
  ctx.fillStyle = p.textSecondary;
  ctx.font = "400 22px sans-serif";
  ctx.fillText(spec.footer.hint, 64, 1110);

  return {
    ok: true,
    drawnItems: (spec.items || []).length,
    drawnImages
  };
}

module.exports = {
  drawRoundedRectPath,
  renderOotdPosterToContext
};
