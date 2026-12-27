"use strict";

// Border flood-fill background removal with soft-edge feathering, background color despill,
// and tight auto-crop + uniform centered studio padding for solid-background PNG images.
// Uses pure JS + pngjs (already bundled in aiGateway) so serverless CloudFunctions
// finish within ~50-250ms, well inside the 60s WeChat CloudFunction limit.

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function clampByte(value) {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

function sampleCornerBackground(data, width, height) {
  const points = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1]
  ];
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let i = 0; i < points.length; i += 1) {
    const idx = (points[i][1] * width + points[i][0]) * 4;
    if (data[idx + 3] > 8) {
      r += data[idx];
      g += data[idx + 1];
      b += data[idx + 2];
      count += 1;
    }
  }
  if (count === 0) return null;
  return {
    r: Math.round(r / count),
    g: Math.round(g / count),
    b: Math.round(b / count)
  };
}

function hasTransparentCorners(data, width, height) {
  const cw = Math.max(1, Math.floor(width * 0.08));
  const ch = Math.max(1, Math.floor(height * 0.08));
  return [0, height - ch].every((top) =>
    [0, width - cw].every((left) => {
      let clear = 0;
      for (let y = top; y < top + ch; y += 1) {
        for (let x = left; x < left + cw; x += 1) {
          if (data[(y * width + x) * 4 + 3] <= 8) clear += 1;
        }
      }
      return clear >= cw * ch * 0.5;
    })
  );
}

/**
 * Finds the tight foreground bounding box and centers/scales the garment onto a clean
 * transparent canvas of the same dimensions with uniform breathing padding.
 *
 * @param {Buffer|Uint8Array} rgbaData
 * @param {number} width
 * @param {number} height
 * @param {number} [paddingRatio=0.08]
 * @param {number} [alphaThreshold=16]
 * @returns {{ data: Buffer, width: number, height: number, bbox: { left: number, top: number, right: number, bottom: number } | null }}
 */
function centerAndPadRgba(rgbaData, width, height, paddingRatio = 0.08, alphaThreshold = 16) {
  if (width <= 2 || height <= 2) {
    return { data: Buffer.from(rgbaData), width, height, bbox: null };
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (rgbaData[(y * width + x) * 4 + 3] >= alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { data: Buffer.from(rgbaData), width, height, bbox: null };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const pad = Math.max(0.02, Math.min(0.3, Number(paddingRatio) || 0.08));
  const availW = Math.max(1, Math.round(width * (1 - 2 * pad)));
  const availH = Math.max(1, Math.round(height * (1 - 2 * pad)));
  const scale = Math.min(availW / cropW, availH / cropH);
  const targetW = Math.max(1, Math.min(width, Math.round(cropW * scale)));
  const targetH = Math.max(1, Math.min(height, Math.round(cropH * scale)));
  const offsetX = Math.floor((width - targetW) / 2);
  const offsetY = Math.floor((height - targetH) / 2);

  const out = Buffer.alloc(width * height * 4);
  for (let dy = 0; dy < targetH; dy += 1) {
    const sy = minY + ((dy + 0.5) * cropH) / targetH - 0.5;
    const y0 = Math.max(minY, Math.min(maxY, Math.floor(sy)));
    const y1 = Math.max(minY, Math.min(maxY, y0 + 1));
    const fy = Math.max(0, Math.min(1, sy - y0));

    for (let dx = 0; dx < targetW; dx += 1) {
      const sx = minX + ((dx + 0.5) * cropW) / targetW - 0.5;
      const x0 = Math.max(minX, Math.min(maxX, Math.floor(sx)));
      const x1 = Math.max(minX, Math.min(maxX, x0 + 1));
      const fx = Math.max(0, Math.min(1, sx - x0));

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const dstIdx = ((offsetY + dy) * width + (offsetX + dx)) * 4;
      out[dstIdx] = clampByte(
        rgbaData[i00] * w00 + rgbaData[i10] * w10 + rgbaData[i01] * w01 + rgbaData[i11] * w11
      );
      out[dstIdx + 1] = clampByte(
        rgbaData[i00 + 1] * w00 + rgbaData[i10 + 1] * w10 + rgbaData[i01 + 1] * w01 + rgbaData[i11 + 1] * w11
      );
      out[dstIdx + 2] = clampByte(
        rgbaData[i00 + 2] * w00 + rgbaData[i10 + 2] * w10 + rgbaData[i01 + 2] * w01 + rgbaData[i11 + 2] * w11
      );
      out[dstIdx + 3] = clampByte(
        rgbaData[i00 + 3] * w00 + rgbaData[i10 + 3] * w10 + rgbaData[i01 + 3] * w01 + rgbaData[i11 + 3] * w11
      );
    }
  }

  return {
    data: out,
    width,
    height,
    bbox: { left: offsetX, top: offsetY, right: offsetX + targetW, bottom: offsetY + targetH }
  };
}

/**
 * Flood-fills connected border pixels close to the corner background color and clears their alpha,
 * with a 1-pixel soft-edge anti-alias feather and background color despill to eliminate halos.
 *
 * @param {Buffer|Uint8Array} rgbaData - RGBA pixel buffer (mutated on a fresh copy)
 * @param {number} width
 * @param {number} height
 * @param {number} [tolerance=28] - Euclidean RGB threshold (8..80)
 * @param {{ despill?: boolean, autoCenter?: boolean, paddingRatio?: number }} [options]
 * @returns {{ data: Buffer, removedPixels: number, alreadyTransparent: boolean }}
 */
function keyOutBorderBackground(rgbaData, width, height, tolerance = 28, options = {}) {
  const out = Buffer.from(rgbaData);
  const despill = options.despill !== false;
  const autoCenter = options.autoCenter === true;
  const paddingRatio = typeof options.paddingRatio === "number" ? options.paddingRatio : 0.08;

  if (hasTransparentCorners(out, width, height)) {
    const finalData = autoCenter ? centerAndPadRgba(out, width, height, paddingRatio).data : out;
    return { data: finalData, removedPixels: 0, alreadyTransparent: true };
  }

  const bg = sampleCornerBackground(out, width, height);
  if (!bg) {
    return { data: out, removedPixels: 0, alreadyTransparent: true };
  }

  const total = width * height;
  const visited = new Uint8Array(total);
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  function trySeed(x, y) {
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (out[idx + 3] <= 8) {
      visited[pos] = 1;
      return;
    }
    const dist = colorDistance(out[idx], out[idx + 1], out[idx + 2], bg.r, bg.g, bg.b);
    if (dist <= tolerance) {
      visited[pos] = 1;
      queue[tail] = pos;
      tail += 1;
    }
  }

  for (let x = 0; x < width; x += 1) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  let removedPixels = 0;
  while (head < tail) {
    const pos = queue[head];
    head += 1;
    removed[pos] = 1;
    out[pos * 4 + 3] = 0;
    removedPixels += 1;

    const x = pos % width;
    const y = (pos - x) / width;
    if (x > 0) trySeed(x - 1, y);
    if (x + 1 < width) trySeed(x + 1, y);
    if (y > 0) trySeed(x, y - 1);
    if (y + 1 < height) trySeed(x, y + 1);
  }

  // Soft 1-px anti-alias feather + background color despill on foreground boundary pixels
  const featherMax = tolerance * 1.65;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const pos = y * width + x;
      if (removed[pos]) continue;
      if (!removed[pos - 1] && !removed[pos + 1] && !removed[pos - width] && !removed[pos + width]) {
        continue;
      }
      const idx = pos * 4;
      const dist = colorDistance(out[idx], out[idx + 1], out[idx + 2], bg.r, bg.g, bg.b);
      if (dist < featherMax) {
        const ratio = Math.max(0, Math.min(1, (dist - tolerance) / Math.max(1, featherMax - tolerance)));
        out[idx + 3] = clampByte(out[idx + 3] * ratio);
        if (despill && out[idx + 3] > 0) {
          const fgWeight = Math.max(0.25, ratio);
          const invBg = 1 - fgWeight;
          out[idx] = clampByte((out[idx] - invBg * bg.r) / fgWeight);
          out[idx + 1] = clampByte((out[idx + 1] - invBg * bg.g) / fgWeight);
          out[idx + 2] = clampByte((out[idx + 2] - invBg * bg.b) / fgWeight);
        }
      }
    }
  }

  const finalData = autoCenter && removedPixels > 0 ? centerAndPadRgba(out, width, height, paddingRatio).data : out;
  return { data: finalData, removedPixels, alreadyTransparent: false };
}

module.exports = {
  colorDistance,
  sampleCornerBackground,
  hasTransparentCorners,
  centerAndPadRgba,
  keyOutBorderBackground
};
