"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const cloud = require("../../miniprogram/utils/cloud");
const core = require("../../miniprogram/utils/cloud-core");
const weather = require("../../miniprogram/utils/cloud-weather");
const travel = require("../../miniprogram/utils/cloud-travel");
const media = require("../../miniprogram/utils/cloud-media");
const community = require("../../miniprogram/utils/cloud-community");

test("cloud.js facade exports all 39 backwards-compatible functions across domain modules", () => {
  const expectedExports = [
    "init", "formatCloudError", "login",
    "fetchWeatherForecast", "fetchAutoCurrentWeather", "fetchAutoWeatherForecast", "resolveAutoWeatherContext",
    "fetchUserState", "saveUserState", "fetchWardrobeItems", "mergeWardrobeAiResult",
    "fetchAiRecommendationRecords", "saveAiRecommendationRecords", "fetchOutfitRecords", "saveOutfitRecords",
    "syncWardrobeItemsDelta",
    "fetchTravelPlans", "createTravelPlan", "updateTravelPlan", "deleteTravelPlan",
    "uploadAvatar", "logUpload", "uploadWardrobeImage", "getCachedProcessedImageUrl",
    "getProcessedImageUrls", "resolveWardrobeImageUrl", "advanceWardrobeMattingStep",
    "matchWardrobeOutfits", "checkWeatherRecommendation",
    "publishOutfitPost", "syncTransferPostsForWardrobeDelta", "fetchTransferPosts",
    "fetchTransferPostDetail", "toggleTransferFavorite", "incrementTransferPostView",
    "followOutfitToWardrobe", "deleteTransferPost", "reportTransferPost", "fetchFollowedOutfits"
  ];
  expectedExports.forEach((name) => {
    assert.equal(typeof cloud[name], "function", `cloud.${name} must be a function`);
  });

  // Verify domain re-export identity
  assert.equal(cloud.fetchWeatherForecast, weather.fetchWeatherForecast);
  assert.equal(cloud.createTravelPlan, travel.createTravelPlan);
  assert.equal(cloud.uploadWardrobeImage, media.uploadWardrobeImage);
  assert.equal(cloud.fetchTransferPosts, community.fetchTransferPosts);
  assert.equal(cloud.formatCloudError, core.formatCloudError);
});

test("cloud-media appendProcessRule skips duplicate rule and webp originals", () => {
  assert.equal(
    media.appendProcessRule("https://cdn.example.com/a.webp", media.WARDROBE_PREVIEW_RULE, "cloud://x/a.webp"),
    "https://cdn.example.com/a.webp"
  );
  assert.equal(
    media.appendProcessRule("https://cdn.example.com/a.png", media.WARDROBE_PREVIEW_RULE, "cloud://x/a.png"),
    `https://cdn.example.com/a.png?${media.WARDROBE_PREVIEW_RULE}`
  );
});

test("cloud-travel sanitizeTravelPlan normalizes ongoing badge and empty fields", () => {
  const plan = travel.sanitizeTravelPlan({ title: "成都三日游", weatherBadge: "进行中", currentDay: 2 });
  assert.equal(plan.title, "成都三日游");
  assert.equal(plan.weatherBadge, "Ongoing");
  assert.equal(plan.currentDay, "2");
  assert.ok(Array.isArray(plan.days) && plan.days.length > 0);
});
