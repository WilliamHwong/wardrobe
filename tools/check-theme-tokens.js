#!/usr/bin/env node
// Validates all registered themes for required CSS tokens, metadata, WCAG AA contrast,
// and ensures miniprogram WXSS files do not introduce bare hardcoded #hex colors outside var(--...).
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { THEME_LIST, REQUIRED_TOKENS } = require("../miniprogram/themes");
const { contrastRatio } = require("../miniprogram/utils/theme-contrast");

const MIN_AA_RATIO = 4.5;
const failures = [];
const seenIds = new Set();

THEME_LIST.forEach((theme) => {
  const id = String((theme && theme.id) || "").trim();
  if (!id) {
    failures.push("Theme missing id");
    return;
  }
  if (seenIds.has(id)) {
    failures.push(`Duplicate theme id: ${id}`);
  }
  seenIds.add(id);

  if (!theme.name || !theme.englishName || !theme.description) {
    failures.push(`Theme ${id} missing name/englishName/description`);
  }
  if (!Array.isArray(theme.swatch) || theme.swatch.length < 3) {
    failures.push(`Theme ${id} swatch must have at least 3 colors`);
  }
  if (!theme.navBar || !theme.navBar.frontColor || !theme.navBar.backgroundColor) {
    failures.push(`Theme ${id} missing navBar colors`);
  }

  const tokens = theme.tokens || {};
  REQUIRED_TOKENS.forEach((token) => {
    if (!tokens[token]) {
      failures.push(`Theme ${id} missing required token: ${token}`);
    }
  });

  const primaryOnPage = contrastRatio(tokens["--text-primary"], tokens["--bg-page"]);
  if (primaryOnPage < MIN_AA_RATIO) {
    failures.push(`Theme ${id} primary text on page background contrast ${primaryOnPage} < ${MIN_AA_RATIO}`);
  }
  const accentTextOnAccent = contrastRatio(tokens["--accent-text"], tokens["--accent"]);
  if (accentTextOnAccent < MIN_AA_RATIO) {
    failures.push(`Theme ${id} accent text on accent background contrast ${accentTextOnAccent} < ${MIN_AA_RATIO}`);
  }
});

// Scan all WXSS files under miniprogram/ for bare #hex literals outside var(--token, #fallback)
// and outside root CSS custom property declarations (`--token: #hex;`).
function collectWxssFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectWxssFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".wxss")) {
      out.push(full);
    }
  });
  return out;
}

const repoRoot = path.resolve(__dirname, "..");
const wxssFiles = collectWxssFiles(path.join(repoRoot, "miniprogram"));

function stripVarFallbacks(line) {
  return line.replace(/var\(\s*--[a-zA-Z0-9_-]+\s*,[^)]*\)/g, "var(--token)");
}

wxssFiles.forEach((filePath) => {
  const rel = path.relative(repoRoot, filePath).replace(/\\/g, "/");
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  lines.forEach((rawLine, index) => {
    const line = rawLine.replace(/\/\*.*?\*\//g, "");
    // Allow CSS variable declarations like `--status-danger: #b44b4b;`
    if (/^\s*--[a-zA-Z0-9_-]+\s*:/.test(line)) {
      return;
    }
    const stripped = stripVarFallbacks(line);
    const bareHex = stripped.match(/#[0-9a-fA-F]{3,8}\b/g);
    if (bareHex && bareHex.length) {
      failures.push(`Bare hardcoded hex in ${rel}:${index + 1} (${bareHex.join(", ")}) — wrap in var(--token, ...)`);
    }
  });
});

if (failures.length) {
  console.error("Theme token validation failed:");
  failures.forEach((msg, idx) => console.error(`  ${idx + 1}. ${msg}`));
  process.exit(1);
}

console.log(
  `Theme token check passed: ${THEME_LIST.length} themes, ${REQUIRED_TOKENS.length} required tokens each, WCAG AA verified, ${wxssFiles.length} WXSS files free of bare hex colors.`
);
