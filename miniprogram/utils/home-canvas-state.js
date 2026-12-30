// Pure geometry & interaction math for the Home outfit canvas (clamping, zoom, z-order).
"use strict";

const MIN_SLOT_SCALE = 0.6;
const MAX_SLOT_SCALE = 2.2;

function clampNumber(value, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function clampSlotTransform(slot, canvasBounds) {
  const src = slot && typeof slot === "object" ? slot : {};
  const bounds = canvasBounds && typeof canvasBounds === "object" ? canvasBounds : { width: 686, height: 860 };
  const scale = Number(clampNumber(src.scale !== undefined ? src.scale : 1, MIN_SLOT_SCALE, MAX_SLOT_SCALE).toFixed(3));
  const width = Math.max(80, Number(src.width) || 260);
  const height = Math.max(80, Number(src.height) || 260);
  const maxX = Math.max(0, bounds.width - Math.round(width * 0.35));
  const maxY = Math.max(0, bounds.height - Math.round(height * 0.35));
  const minX = -Math.round(width * 0.35);
  const minY = -Math.round(height * 0.35);

  return Object.assign({}, src, {
    x: Math.round(clampNumber(src.x || 0, minX, maxX)),
    y: Math.round(clampNumber(src.y || 0, minY, maxY)),
    scale,
    zIndex: Math.max(1, Math.floor(Number(src.zIndex) || 1))
  });
}

function bringSlotToFront(slots, targetId) {
  const list = Array.isArray(slots) ? slots : [];
  const target = String(targetId || "").trim();
  if (!target || !list.length) return list.slice();

  let maxZ = 0;
  list.forEach((s) => {
    const z = Math.floor(Number(s && s.zIndex) || 1);
    if (z > maxZ) maxZ = z;
  });

  return list.map((s) => {
    if (!s) return s;
    if (String(s.id || "").trim() === target) {
      return Object.assign({}, s, { zIndex: maxZ + 1 });
    }
    return Object.assign({}, s);
  });
}

function computePresetSlotPositions(itemCount, bounds) {
  const b = bounds && typeof bounds === "object" ? bounds : { width: 686, height: 860 };
  const n = Math.max(0, Math.min(5, Number(itemCount) || 0));
  if (n === 0) return [];
  if (n === 1) {
    return [{ x: Math.round(b.width * 0.22), y: Math.round(b.height * 0.16), scale: 1.05, zIndex: 2 }];
  }
  if (n === 2) {
    return [
      { x: Math.round(b.width * 0.16), y: Math.round(b.height * 0.08), scale: 1.0, zIndex: 2 },
      { x: Math.round(b.width * 0.26), y: Math.round(b.height * 0.44), scale: 1.0, zIndex: 1 }
    ];
  }
  const presets = [
    { x: Math.round(b.width * 0.1), y: Math.round(b.height * 0.07), scale: 0.96, zIndex: 3 },
    { x: Math.round(b.width * 0.24), y: Math.round(b.height * 0.42), scale: 0.96, zIndex: 2 },
    { x: Math.round(b.width * 0.56), y: Math.round(b.height * 0.14), scale: 0.82, zIndex: 4 },
    { x: Math.round(b.width * 0.58), y: Math.round(b.height * 0.54), scale: 0.78, zIndex: 4 },
    { x: Math.round(b.width * 0.06), y: Math.round(b.height * 0.56), scale: 0.74, zIndex: 4 }
  ];
  return presets.slice(0, n);
}

module.exports = {
  MIN_SLOT_SCALE,
  MAX_SLOT_SCALE,
  clampSlotTransform,
  bringSlotToFront,
  computePresetSlotPositions
};
