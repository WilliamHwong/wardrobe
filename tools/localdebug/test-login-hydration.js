"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const store = require("../../miniprogram/utils/store");
const cloud = require("../../miniprogram/utils/cloud");
const core = require("../../miniprogram/utils/cloud-core");

function loadApp(fetchUserState, state = store.defaultState) {
  const writes = [];
  const savedStates = [];
  const cloudMock = {
    login: async () => ({ openId: "test-user" }),
    fetchUserState,
    saveUserState: async (value) => writes.push({ type: "state", value: store.clone(value) }),
    saveAiRecommendationRecords: async (value) => writes.push({ type: "ai", value: store.clone(value) }),
    saveOutfitRecords: async (value) => writes.push({ type: "outfit", value: store.clone(value) })
  };
  let app;
  const filename = path.resolve(__dirname, "../../miniprogram/app.js");
  vm.runInNewContext(fs.readFileSync(filename, "utf8"), {
    App(definition) { app = definition; },
    console: { log() {}, warn() {}, error() {} },
    require(name) {
      if (name === "./utils/cloud") return cloudMock;
      if (name === "./utils/store") return Object.assign({}, store, {
        loadState: () => store.clone(state),
        saveState: (value) => savedStates.push(store.clone(value))
      });
      if (name === "./utils/auth") return { saveSession() {}, clearSession() {} };
      if (name === "./utils/env") return { envId: "" };
      throw new Error(`Unexpected app dependency: ${name}`);
    }
  }, { filename });
  app.globalData.cloudReady = true;
  return { app, writes, savedStates };
}

function mockUserStateDb(t, readError, stateRecord) {
  const writes = [];
  const queries = [];
  core.setDbForTest({
    serverDate: () => "server-time",
    collection(name) {
      const query = {
        orderBy() { return this; }, skip() { return this; }, limit() { return this; },
        async get() { queries.push(name); return { data: [] }; }
      };
      return {
        where: () => query,
        doc: () => ({
          async get() {
            if (name === "user_states") {
              if (readError) throw readError;
              return { data: stateRecord };
            }
            return { data: { records: [] } };
          },
          async set({ data }) { writes.push({ name, data }); return {}; }
        })
      };
    }
  });
  t.after(() => core.setDbForTest(null));
  return { writes, queries };
}

test("a failed user-state read rejects instead of initializing over existing cloud state", async (t) => {
  const failure = new Error("TRANSIENT_READ_FAILED");
  const db = mockUserStateDb(t, failure);
  await assert.rejects(cloud.fetchUserState("test-user"), (error) => error === failure);
  assert.equal(db.writes.length, 0);
  assert.ok(!db.queries.includes("user_states"), "a failed read must not start legacy migration");
});

test("a genuinely missing user-state document still initializes a new user", async (t) => {
  const db = mockUserStateDb(t, new Error("DOCUMENT_NOT_EXISTS"));
  assert.equal(await cloud.fetchUserState("test-user"), null);
  assert.equal(db.writes.length, 1);
  assert.equal(db.writes[0].name, "user_states");
});

test("an existing user-state document is returned without initialization", async (t) => {
  const db = mockUserStateDb(t, null, { state: { userProfile: { nickname: "云端昵称" } } });
  const state = await cloud.fetchUserState("test-user");
  assert.equal(state.userProfile.nickname, "云端昵称");
  assert.equal(db.writes.length, 0);
});

test("login keeps authentication but does not write local defaults after a failed remote read", async () => {
  const h = loadApp(async () => { throw new Error("TRANSIENT_READ_FAILED"); });
  const result = await h.app.login({ nickname: "新昵称" });
  assert.equal(result.state.auth.openId, "test-user");
  assert.equal(result.state.auth.isLoggedIn, true);
  assert.equal(result.state.userProfile.nickname, "新昵称");
  assert.equal(result.isNewUser, false);
  assert.deepEqual(h.writes, []);
});

test("background login sync rejects before mutating local state or writing remote defaults", async () => {
  const local = store.mergeState(store.defaultState, { auth: { isLoggedIn: true, openId: "test-user" } });
  const failure = new Error("TRANSIENT_READ_FAILED");
  const h = loadApp(async () => { throw failure; }, local);
  const before = store.clone(h.app.getState());
  await assert.rejects(h.app.finishLoginSync({ nickname: "不应覆盖" }), (error) => error === failure);
  assert.deepEqual(h.app.getState(), before);
  assert.deepEqual(h.writes, []);
  assert.deepEqual(h.savedStates, []);
});

test("both login flows still save fetched history and initialize confirmed new users", async () => {
  for (const method of ["login", "finishLoginSync"]) {
    for (const remote of [null, {
      userProfile: { nickname: "云端昵称" },
      aiRecommendationRecords: [{ id: "remote-ai" }],
      outfitRecords: [{ id: "remote-outfit" }]
    }]) {
      const local = store.mergeState(store.defaultState, { auth: { isLoggedIn: true, openId: "test-user" } });
      const h = loadApp(async () => remote, local);
      const result = await h.app[method]({ nickname: "更新昵称" });
      assert.equal(h.writes.length, 3);
      assert.deepEqual(h.writes.find((write) => write.type === "ai").value, remote ? remote.aiRecommendationRecords : []);
      assert.deepEqual(h.writes.find((write) => write.type === "outfit").value, remote ? remote.outfitRecords : []);
      if (method === "login") assert.equal(result.isNewUser, !remote);
    }
  }
});
