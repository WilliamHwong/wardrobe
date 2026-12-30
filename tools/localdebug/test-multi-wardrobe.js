"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  DEFAULT_SPACE_ID,
  normalizeSpaces,
  addWardrobeSpace,
  filterItemsBySpace,
  assignItemsToSpace
} = require("../../miniprogram/utils/multi-wardrobe");

test("multi-wardrobe manages default and family spaces with limits and deduplication", () => {
  const init = normalizeSpaces([]);
  assert.equal(init.length, 1);
  assert.equal(init[0].id, DEFAULT_SPACE_ID);

  const added = addWardrobeSpace(init, "伴侣衣橱", "partner");
  assert.equal(added.ok, true);
  assert.equal(added.spaces.length, 2);

  const dup = addWardrobeSpace(added.spaces, "伴侣衣橱");
  assert.equal(dup.ok, false);
  assert.equal(dup.error, "SPACE_NAME_DUPLICATE");

  const items = [
    { id: "g1", title: "风衣" },
    { id: "g2", title: "男士衬衫", wardrobeSpaceId: "partner" }
  ];
  assert.equal(filterItemsBySpace(items, DEFAULT_SPACE_ID).length, 1);
  assert.equal(filterItemsBySpace(items, "partner").length, 1);

  const moved = assignItemsToSpace(items, ["g1"], "partner");
  assert.equal(filterItemsBySpace(moved, "partner").length, 2);
});
