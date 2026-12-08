import test from "node:test";
import assert from "node:assert/strict";
import { createAuthManager, SESSION_STORAGE_KEY } from "../src/sw/auth-manager.js";

function memoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    store,
    async get(key) {
      return { [key]: store[key] };
    },
    async set(obj) {
      Object.assign(store, obj);
    },
    async remove(key) {
      delete store[key];
    },
  };
}

test("getValidAccessToken throws SESSION_MISSING when empty", async () => {
  const auth = createAuthManager({ storage: memoryStorage() });
  await assert.rejects(() => auth.getValidAccessToken(), /SESSION_MISSING/);
});

test("getValidAccessToken returns cached token without refreshing when valid", async () => {
  let calls = 0;
  const auth = createAuthManager({
    storage: memoryStorage({
      [SESSION_STORAGE_KEY]: {
        access_token: "tok-live",
        refresh_token: "ref-1",
        expires_at: 2000,
      },
    }),
    nowSec: () => 1000,
    fetchFn: async () => {
      calls += 1;
      throw new Error("should not fetch");
    },
  });

  assert.equal(await auth.getValidAccessToken(), "tok-live");
  assert.equal(calls, 0);
});

test("getValidAccessToken deduplicates concurrent refreshes and persists rotated token", async () => {
  let calls = 0;
  const storage = memoryStorage({
    [SESSION_STORAGE_KEY]: {
      access_token: "tok-old",
      refresh_token: "ref-old",
      expires_at: 1030,
      user: { id: "u1", email: "a@example.com" },
    },
  });

  const auth = createAuthManager({
    storage,
    nowSec: () => 1000,
    fetchFn: async (_url, init) => {
      calls += 1;
      assert.equal(JSON.parse(init.body).refresh_token, "ref-old");
      await new Promise((r) => setTimeout(r, 20));
      return new Response(
        JSON.stringify({
          access_token: "tok-new",
          refresh_token: "ref-new",
          expires_in: 3600,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  });

  const tokens = await Promise.all([
    auth.getValidAccessToken(),
    auth.getValidAccessToken(),
    auth.getValidAccessToken(),
  ]);

  assert.deepEqual(tokens, ["tok-new", "tok-new", "tok-new"]);
  assert.equal(calls, 1);
  assert.equal(storage.store[SESSION_STORAGE_KEY].refresh_token, "ref-new");
  assert.equal(storage.store[SESSION_STORAGE_KEY].access_token, "tok-new");
});

test("getValidAccessToken clears session and throws SESSION_EXPIRED on 400/401", async () => {
  const storage = memoryStorage({
    [SESSION_STORAGE_KEY]: {
      access_token: "tok-old",
      refresh_token: "ref-bad",
      expires_at: 1000,
    },
  });
  const auth = createAuthManager({
    storage,
    nowSec: () => 1000,
    fetchFn: async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }),
  });

  await assert.rejects(() => auth.getValidAccessToken(), /SESSION_EXPIRED/);
  assert.equal(storage.store[SESSION_STORAGE_KEY], undefined);
});
