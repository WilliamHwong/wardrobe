"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  buildFileFingerprint,
  dedupeBatchFiles,
  summarizeBatchIngest
} = require("../../miniprogram/utils/batch-ingest");

test("buildFileFingerprint builds deterministic fingerprints from dims+size or name+size", () => {
  assert.equal(buildFileFingerprint({ width: 1080, height: 1440, size: 245000 }), "dim:1080x1440:sz:245000");
  assert.equal(buildFileFingerprint({ tempFilePath: "/tmp/IMG_001.JPG", size: 88000 }), "name:img_001.jpg:sz:88000");
});

test("dedupeBatchFiles removes intra-batch and existing duplicates and formats summary", () => {
  const files = [
    { tempFilePath: "/a/1.jpg", width: 800, height: 1000, size: 120000 },
    { tempFilePath: "/a/1_copy.jpg", width: 800, height: 1000, size: 120000 },
    { tempFilePath: "/a/2.jpg", width: 900, height: 1200, size: 150000 },
    { tempFilePath: "/a/old.jpg", width: 600, height: 600, size: 90000 }
  ];
  const res = dedupeBatchFiles(files, ["dim:600x600:sz:90000"]);
  assert.equal(res.acceptedCount, 2);
  assert.equal(res.duplicateCount, 2);
  assert.match(summarizeBatchIngest(res), /2 张新图.*2 张重复图/);
});
