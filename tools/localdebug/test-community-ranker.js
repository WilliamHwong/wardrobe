"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  rankCommunityPosts,
  extractTrendingTags
} = require("../../miniprogram/utils/community-ranker");

test("rankCommunityPosts boosts posts aligned with learned tasteProfile and labels match tag", () => {
  const posts = [
    { id: "p1", title: "荧光绿街头工装", caption: "街头潮酷", sceneLabel: "街头", likeCount: 2, viewCount: 10 },
    { id: "p2", title: "燕麦米色极简通勤风", caption: "米色羊毛开衫", sceneLabel: "通勤", likeCount: 1, viewCount: 10 }
  ];
  const profile = {
    totalEvents: 5,
    colorWeights: { 米色: 9, 荧光绿: -4 },
    styleWeights: { 极简通勤: 6 }
  };
  const ranked = rankCommunityPosts(posts, profile);
  assert.equal(ranked[0].id, "p2");
  assert.match(ranked[0].tasteMatchTag, /契合偏好/);
});

test("extractTrendingTags aggregates scene labels and custom tags", () => {
  const tags = extractTrendingTags([
    { sceneLabel: "通勤", tags: ["法式", "极简"] },
    { sceneLabel: "通勤", tags: ["法式"] },
    { sceneLabel: "度假", tags: ["法式"] }
  ], 2);
  assert.equal(tags[0].tag, "法式");
  assert.equal(tags[0].count, 3);
  assert.equal(tags[1].tag, "通勤");
});
