"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

function createStorageHarness(t) {
  const originalWx = global.wx;
  const storePath = require.resolve("../../miniprogram/utils/store");
  delete require.cache[storePath];
  const storage = new Map();
  const pending = [];
  const writes = [];
  global.wx = {
    getStorageSync(key) {
      return storage.has(key) ? JSON.parse(JSON.stringify(storage.get(key))) : "";
    },
    setStorage(request) {
      const write = Object.assign({}, request, { data: JSON.parse(JSON.stringify(request.data)) });
      pending.push(write);
      writes.push(write);
    }
  };
  const store = require(storePath);
  t.after(() => {
    global.wx = originalWx;
    delete require.cache[storePath];
  });
  function completeNext(key, fail = false) {
    const index = pending.findIndex((write) => write.key === key);
    assert.ok(index >= 0, `Expected a pending write for ${key}`);
    const [write] = pending.splice(index, 1);
    if (fail) {
      write.fail({ errMsg: "storage temporarily unavailable" });
    } else {
      storage.set(write.key, write.data);
      write.success();
    }
  }
  return {
    store,
    pending,
    writes,
    save(nickname) {
      store.saveState(store.mergeState(store.defaultState, { userProfile: { nickname } }), { immediate: true });
    },
    completeNext,
    completeAll() {
      while (pending.length) completeNext(pending[0].key);
    }
  };
}

test("storage writes for the same key wait for the previous write", (t) => {
  const h = createStorageHarness(t);
  h.save("first");
  h.save("latest");
  assert.equal(h.pending.filter((write) => write.key === h.store.STORAGE_KEY).length, 1);
  h.completeAll();
  assert.equal(h.store.loadState().userProfile.nickname, "latest");
});

test("reverting to a saved value while another write is pending persists the revert", (t) => {
  const h = createStorageHarness(t);
  h.save("original");
  h.completeAll();
  h.save("temporary");
  h.save("original");
  h.completeAll();
  assert.equal(h.store.loadState().userProfile.nickname, "original");
});

test("pending writes keep the newest snapshot and skip intermediate snapshots", (t) => {
  const h = createStorageHarness(t);
  h.save("first");
  h.save("intermediate");
  h.save("latest");
  h.completeAll();
  assert.equal(h.store.loadState().userProfile.nickname, "latest");
  assert.deepEqual(
    h.writes.filter((write) => write.key === h.store.STORAGE_KEY).map((write) => write.data.userProfile.nickname),
    ["first", "latest"]
  );
});

test("a failed write releases the newest queued snapshot", (t) => {
  const h = createStorageHarness(t);
  h.save("first");
  h.save("latest");
  h.completeNext(h.store.STORAGE_KEY, true);
  h.completeAll();
  assert.equal(h.store.loadState().userProfile.nickname, "latest");
});

test("unchanged snapshots still avoid redundant storage writes", (t) => {
  const h = createStorageHarness(t);
  h.save("same");
  h.save("same");
  h.completeAll();
  const count = h.writes.length;
  h.save("same");
  assert.equal(h.writes.length, count);
  assert.equal(h.pending.length, 0);
});
