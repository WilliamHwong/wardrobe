"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const core = require("../../miniprogram/utils/cloud-core");
const travel = require("../../miniprogram/utils/cloud-travel");
const { defaultState, travelPlan } = require("../../miniprogram/utils/data");
const clone = (value) => JSON.parse(JSON.stringify(value));

function createDb(t, initialPlan) {
  let record = Object.assign({ _id: "trip-1", userOpenId: "test-user" }, initialPlan);
  const collection = {
    async add({ data }) {
      record = Object.assign({ _id: "trip-1" }, clone(data));
      return { _id: record._id };
    },
    doc() {
      return { async update({ data }) {
        record = Object.assign({}, record, clone(data));
        return { stats: { updated: 1 } };
      } };
    },
    where() {
      return {
        orderBy() { return this; },
        skip() { return this; },
        limit() { return this; },
        async get() { return { data: [clone(record)] }; }
      };
    }
  };
  core.setDbForTest({
    serverDate: () => "2026-12-31T00:00:00.000Z",
    collection: () => collection
  });
  t.after(() => core.setDbForTest(null));
  return () => record;
}

test("cloud travel normalization preserves explicit empty packing lists and legacy defaults", () => {
  assert.deepEqual(travel.sanitizeTravelPlan({ packingItems: [] }).packingItems, []);
  for (const source of [{}, { packingItems: null }, { packingItems: "invalid" }]) {
    assert.deepEqual(travel.sanitizeTravelPlan(source).packingItems, travelPlan.packingItems);
  }
});

test("empty packing lists survive cloud creation, updates and reads", async (t) => {
  const readRecord = createDb(t);
  const created = await travel.createTravelPlan({ packingItems: [] }, "test-user");
  assert.deepEqual(created.packingItems, []);
  assert.deepEqual(readRecord().packingItems, []);
  await travel.updateTravelPlan(created.id, { packingItems: [{ id: "one-item" }] }, "test-user");
  await travel.updateTravelPlan(created.id, { packingItems: [] }, "test-user");
  assert.deepEqual(readRecord().packingItems, []);
  const fetched = await travel.fetchTravelPlans("test-user");
  assert.deepEqual(fetched[0].packingItems, []);
});

test("deleting the last packing item stays empty in the page and after a cloud refresh", async (t) => {
  const state = Object.assign(clone(defaultState), {
    wardrobeItems: [],
    auth: { isLoggedIn: true, openId: "test-user" }
  });
  const trip = Object.assign(clone(travelPlan), {
    id: "trip-1",
    packingItems: [{ id: "last-item", name: "最后一件行李" }],
    packing: { "last-item": false }
  });
  const readRecord = createDb(t, trip);
  const original = { wx: global.wx, getApp: global.getApp, Page: global.Page };
  const pagePath = require.resolve("../../miniprogram/pages/travel/index");
  delete require.cache[pagePath];
  let definition;
  global.getApp = () => ({
    getState: () => state,
    globalData: { cloudReady: true },
    requireLoginAction: async () => true,
    updateState: async (patch) => Object.assign(state, patch)
  });
  global.Page = (page) => { definition = page; };
  global.wx = { getStorageSync: () => "", showToast() {} };
  t.after(() => {
    Object.assign(global, original);
    delete require.cache[pagePath];
  });
  require(pagePath);
  const page = Object.assign({}, definition, {
    data: { trip, tripId: trip.id, travelPlans: [trip], hasTrip: true },
    setData(patch) { Object.assign(this.data, patch); },
    syncTabBarVisibility() {},
    persistTravelPlansCache() {},
    canUseTravelPlanCloud: () => true
  });
  await page.onDeletePack({ currentTarget: { dataset: { key: "last-item" } } });
  assert.deepEqual(page.data.packingItems, []);
  assert.equal(page.data.progressCount, "0 / 0");
  assert.equal(page.data.progressText, "0%");
  assert.deepEqual(readRecord().packingItems, []);
  page.setActiveTrip(await travel.fetchTravelPlans("test-user"), trip.id);
  assert.deepEqual(page.data.packingItems, []);
  assert.deepEqual(trip.packingItems, [{ id: "last-item", name: "最后一件行李" }]);
});
