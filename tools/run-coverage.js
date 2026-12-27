#!/usr/bin/env node
// Runs node:test suites with Node's built-in V8 coverage summary (Node >= 20).
"use strict";

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const repoRoot = path.resolve(__dirname, "..");
const testDir = path.join(repoRoot, "tools", "localdebug");
const nodeTestFiles = fs
  .readdirSync(testDir)
  .filter((name) => name.startsWith("test-") && name.endsWith(".js"))
  .map((name) => path.join(testDir, name))
  .filter((filePath) => fs.readFileSync(filePath, "utf8").includes('require("node:test")'));

const res = spawnSync(
  process.execPath,
  ["--test", "--experimental-test-coverage", "--test-reporter=dot", ...nodeTestFiles],
  {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...process.env, MOCK_AI: process.env.MOCK_AI || "1" }
  }
);

if (res.status !== 0) {
  process.exit(res.status || 1);
}
console.log(`\nCoverage run completed across ${nodeTestFiles.length} node:test suites.`);
