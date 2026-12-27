// Pure RFC-4180 CSV parser for Wardrobe backup imports (supports English and Chinese headers).
"use strict";

const { sanitizeGarmentForExport } = require("./wardrobe-export");

const HEADER_ALIAS_MAP = {
  id: "id",
  编号: "id",
  name: "name",
  title: "name",
  名称: "name",
  单品名称: "name",
  category: "category",
  品类: "category",
  类目: "category",
  subcategory: "subCategory",
  细分款式: "subCategory",
  brand: "brand",
  品牌: "brand",
  colors: "colors",
  color: "colors",
  颜色: "colors",
  seasons: "seasons",
  season: "seasons",
  季节: "seasons",
  material: "material",
  材质: "material",
  price: "price",
  purchaseprice: "price",
  价格: "price",
  wearcount: "wearCount",
  穿着次数: "wearCount",
  status: "status",
  状态: "status"
};

const CATEGORY_CN_MAP = {
  上装: "tops",
  下装: "bottoms",
  外套: "outerwear",
  连衣裙: "dresses",
  裙装: "dresses",
  鞋履: "shoes",
  鞋包: "shoes",
  配饰: "accessories"
};

function parseCsvRows(rawText) {
  const text = String(rawText || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => String(c || "").trim() !== ""));
}

function splitListField(value) {
  return String(value || "")
    .split(/[/、|;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeCategory(raw) {
  const text = String(raw || "").trim();
  if (!text) return "tops";
  if (CATEGORY_CN_MAP[text]) return CATEGORY_CN_MAP[text];
  return text.toLowerCase();
}

function parseWardrobeCsvBackup(rawCsv) {
  const rows = parseCsvRows(rawCsv);
  if (rows.length < 2) {
    throw new Error("WARDROBE_BACKUP_INVALID_CSV");
  }

  const headerCells = rows[0].map((h) => {
    const key = String(h || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
    return HEADER_ALIAS_MAP[key] || HEADER_ALIAS_MAP[String(h || "").trim()] || "";
  });

  if (!headerCells.includes("name")) {
    throw new Error("WARDROBE_BACKUP_CSV_MISSING_NAME");
  }

  const items = [];
  for (let r = 1; r < rows.length; r += 1) {
    const cells = rows[r];
    const record = {};
    headerCells.forEach((field, idx) => {
      if (!field) return;
      record[field] = cells[idx] !== undefined ? String(cells[idx]).trim() : "";
    });

    const name = String(record.name || "").trim();
    if (!name) continue;

    const sanitized = sanitizeGarmentForExport({
      id: record.id || "",
      name,
      category: normalizeCategory(record.category),
      subCategory: record.subCategory || "",
      brand: record.brand || "",
      colors: splitListField(record.colors),
      seasons: splitListField(record.seasons),
      material: record.material || "",
      price: Number(String(record.price || "").replace(/[^\d.]/g, "")) || 0,
      wearCount: Number(record.wearCount || 0) || 0,
      status: record.status || "active"
    });
    if (sanitized && sanitized.name) {
      items.push(sanitized);
    }
  }

  return {
    schemaVersion: "csv-1.0",
    items
  };
}

module.exports = {
  parseCsvRows,
  parseWardrobeCsvBackup
};
