// Pure inspiration community feed personalization ranker & trending tag extractor.
"use strict";

const { normalizeTasteProfile } = require("./taste-profile");

function computePostEngagementScore(post) {
  const likes = Math.max(0, Number(post && post.likeCount) || 0);
  const views = Math.max(0, Number(post && post.viewCount) || 0);
  const saves = Math.max(0, Number(post && post.saveCount) || 0);
  return likes * 3 + saves * 4 + Math.min(20, Math.sqrt(views));
}

function computeTasteMatchBoost(post, rawProfile) {
  const profile = normalizeTasteProfile(rawProfile);
  if (!post || profile.totalEvents === 0) return { boost: 0, matchedTag: "" };

  const haystack = [
    post.title,
    post.caption,
    post.sceneLabel,
    Array.isArray(post.tags) ? post.tags.join(" ") : ""
  ]
    .filter(Boolean)
    .join(" ");

  let boost = 0;
  let matchedTag = "";
  let bestWeight = 0;

  Object.entries(profile.colorWeights || {}).forEach(([color, w]) => {
    const num = Number(w) || 0;
    if (color && haystack.includes(color)) {
      boost += num * 0.8;
      if (num > bestWeight) {
        bestWeight = num;
        matchedTag = color;
      }
    }
  });

  Object.entries(profile.styleWeights || {}).forEach(([style, w]) => {
    const num = Number(w) || 0;
    if (style && haystack.includes(style)) {
      boost += num * 1.1;
      if (num > bestWeight) {
        bestWeight = num;
        matchedTag = style;
      }
    }
  });

  return {
    boost: Math.round(Math.max(-10, Math.min(25, boost)) * 10) / 10,
    matchedTag
  };
}

function rankCommunityPosts(posts, tasteProfile) {
  return (Array.isArray(posts) ? posts : [])
    .filter((p) => p && typeof p === "object")
    .map((post, index) => {
      const engagement = computePostEngagementScore(post);
      const taste = computeTasteMatchBoost(post, tasteProfile);
      return Object.assign({}, post, {
        _rankScore: Math.round((engagement + taste.boost) * 100) / 100,
        _origIndex: index,
        tasteMatchTag: taste.matchedTag ? `契合偏好·${taste.matchedTag}` : ""
      });
    })
    .sort((a, b) => (b._rankScore !== a._rankScore ? b._rankScore - a._rankScore : a._origIndex - b._origIndex))
    .map((entry) => {
      const copy = Object.assign({}, entry);
      delete copy._rankScore;
      delete copy._origIndex;
      return copy;
    });
}

function extractTrendingTags(posts, limit = 5) {
  const counts = Object.create(null);
  (Array.isArray(posts) ? posts : []).forEach((post) => {
    if (!post || typeof post !== "object") return;
    const tagList = [];
    if (post.sceneLabel) tagList.push(String(post.sceneLabel).trim());
    if (Array.isArray(post.tags)) {
      post.tags.forEach((t) => {
        const clean = String(t || "").trim();
        if (clean) tagList.push(clean);
      });
    }
    tagList.forEach((tag) => {
      counts[tag] = (counts[tag] || 0) + 1;
    });
  });

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.max(1, Number(limit) || 5))
    .map(([tag, count]) => ({ tag, count }));
}

module.exports = {
  computePostEngagementScore,
  rankCommunityPosts,
  extractTrendingTags
};
