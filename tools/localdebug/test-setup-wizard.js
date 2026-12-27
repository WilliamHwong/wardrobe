"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { parseArgs, buildEnvChecklist, applyWizardPlan } = require("../setup-wizard");

test("setup-wizard parseArgs and buildEnvChecklist support both cutout modes", () => {
  const parsed = parseArgs(["--non-interactive", "--env-id", "demo-env-1", "--mode", "fastapi", "--theme", "obsidian", "--lock-theme"]);
  assert.equal(parsed.nonInteractive, true);
  assert.equal(parsed.envId, "demo-env-1");
  assert.equal(parsed.mode, "fastapi");
  assert.equal(parsed.theme, "obsidian");
  assert.equal(parsed.lockTheme, true);

  const fastApiList = buildEnvChecklist("fastapi");
  assert.equal(fastApiList.mode, "fastapi");
  assert.ok(fastApiList.envVars.some((v) => v.startsWith("RELAY_SIGNING_SECRET=")));

  const aliyunList = buildEnvChecklist("aliyun-dashscope");
  assert.equal(aliyunList.mode, "aliyun-dashscope");
  assert.ok(aliyunList.envVars.some((v) => v.startsWith("ALIYUN_API_KEY=")));
});

test("setup-wizard applyWizardPlan writes gitignored local configs into isolated outDir", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "wardrobe-wizard-"));
  try {
    const res = applyWizardPlan({
      outDir: tmpDir,
      envId: "cloudbase-sample-env",
      appid: "touristappid",
      mode: "aliyun-dashscope",
      theme: "sage",
      lockTheme: false,
      updateThemeConfig: true
    });

    assert.equal(res.theme, "sage");
    assert.equal(res.written.length, 3);

    const rc = JSON.parse(fs.readFileSync(path.join(tmpDir, "cloudbaserc.json"), "utf8"));
    assert.equal(rc.envId, "cloudbase-sample-env");
    assert.ok(Array.isArray(rc.functions) && rc.functions.length >= 11);

    const priv = JSON.parse(fs.readFileSync(path.join(tmpDir, "project.private.config.json"), "utf8"));
    assert.equal(priv.appid, "touristappid");

    const themeJs = fs.readFileSync(path.join(tmpDir, "miniprogram", "config", "theme.js"), "utf8");
    assert.match(themeJs, /DEFAULT_THEME: "sage"/);
    assert.match(themeJs, /ALLOW_RUNTIME_THEME_SWITCH: true/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
