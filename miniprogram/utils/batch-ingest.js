// Pure batch album photo deduplication & pre-flight ingest planner.
"use strict";

function buildFileFingerprint(file) {
  if (!file || typeof file !== "object") return "";
  const rawPath = String(file.tempFilePath || file.path || file.name || "").trim();
  const baseName = rawPath.split(/[\\/]/).pop() || "";
  const size = Math.max(0, Math.floor(Number(file.size || 0)));
  const width = Math.max(0, Math.floor(Number(file.width || 0)));
  const height = Math.max(0, Math.floor(Number(file.height || 0)));

  if (size > 0 && width > 0 && height > 0) {
    return `dim:${width}x${height}:sz:${size}`;
  }
  if (size > 0 && baseName) {
    return `name:${baseName.toLowerCase()}:sz:${size}`;
  }
  return baseName ? `name:${baseName.toLowerCase()}` : "";
}

function dedupeBatchFiles(files, existingFingerprints = []) {
  const seen = new Set(
    (Array.isArray(existingFingerprints) ? existingFingerprints : [])
      .map((fp) => String(fp || "").trim())
      .filter(Boolean)
  );
  const accepted = [];
  const duplicates = [];

  (Array.isArray(files) ? files : []).forEach((file, index) => {
    if (!file || typeof file !== "object") return;
    const fp = buildFileFingerprint(file);
    if (fp && seen.has(fp)) {
      duplicates.push({ index, fingerprint: fp, file });
      return;
    }
    if (fp) seen.add(fp);
    accepted.push(Object.assign({}, file, { fingerprint: fp }));
  });

  return {
    accepted,
    duplicates,
    acceptedCount: accepted.length,
    duplicateCount: duplicates.length
  };
}

function summarizeBatchIngest(result) {
  const res = result && typeof result === "object" ? result : {};
  const accepted = Number(res.acceptedCount || 0);
  const dupes = Number(res.duplicateCount || 0);
  if (accepted === 0 && dupes === 0) return "未选择可导入图片";
  if (dupes === 0) return `已准备导入 ${accepted} 张衣物图片`;
  if (accepted === 0) return `所选 ${dupes} 张图片均已存在，已自动跳过`;
  return `已筛选 ${accepted} 张新图，自动跳过 ${dupes} 张重复图`;
}

module.exports = {
  buildFileFingerprint,
  dedupeBatchFiles,
  summarizeBatchIngest
};
