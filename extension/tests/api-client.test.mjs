import test from "node:test";
import assert from "node:assert/strict";
import { ApiClientError, analyzeRawEmail } from "../src/sw/api-client.js";
import { getCachedResult, putCachedResult } from "../src/sw/result-cache.js";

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

test("analyzeRawEmail posts multipart form with bearer token and fires waking callback on delay", async () => {
  let wakingFired = false;
  const result = await analyzeRawEmail({
    rawEmail: "From: a@example.com\r\nSubject: Hi\r\n\r\nBody",
    accessToken: "jwt-123",
    apiBaseUrl: "https://api.example",
    wakingDelayMs: 10,
    retryDelayMs: 0,
    onWaking: () => {
      wakingFired = true;
    },
    fetchFn: async (url, init) => {
      assert.equal(url, "https://api.example/api/analyses/upload");
      assert.equal(init.method, "POST");
      assert.equal(init.headers.Authorization, "Bearer jwt-123");
      assert.ok(init.body instanceof FormData);
      await new Promise((r) => setTimeout(r, 25));
      return new Response(JSON.stringify({ id: "an-1", risk_score: 82, risk_band: "HIGH" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });

  assert.equal(wakingFired, true);
  assert.equal(result.id, "an-1");
});

test("analyzeRawEmail retries once on 503 and does not retry on 401 or 413", async () => {
  let attempts = 0;
  const ok = await analyzeRawEmail({
    rawEmail: "From: a@example.com\r\nSubject: Hi\r\n\r\nBody",
    accessToken: "jwt-123",
    apiBaseUrl: "https://api.example",
    wakingDelayMs: -1,
    retryDelayMs: 0,
    fetchFn: async () => {
      attempts += 1;
      if (attempts === 1) return new Response("waking", { status: 503 });
      return new Response(JSON.stringify({ id: "an-2", risk_score: 12, risk_band: "LOW" }), { status: 200 });
    },
  });
  assert.equal(attempts, 2);
  assert.equal(ok.id, "an-2");

  let authAttempts = 0;
  await assert.rejects(
    () =>
      analyzeRawEmail({
        rawEmail: "From: a@example.com\r\nSubject: Hi\r\n\r\nBody",
        accessToken: "bad",
        apiBaseUrl: "https://api.example",
        wakingDelayMs: -1,
        retryDelayMs: 0,
        fetchFn: async () => {
          authAttempts += 1;
          return new Response("unauthorized", { status: 401 });
        },
      }),
    (err) => err instanceof ApiClientError && err.code === "SESSION_EXPIRED",
  );
  assert.equal(authAttempts, 1);

  let sizeAttempts = 0;
  await assert.rejects(
    () =>
      analyzeRawEmail({
        rawEmail: "From: a@example.com\r\nSubject: Hi\r\n\r\nBody",
        accessToken: "ok",
        apiBaseUrl: "https://api.example",
        wakingDelayMs: -1,
        retryDelayMs: 0,
        fetchFn: async () => {
          sizeAttempts += 1;
          return new Response("too large", { status: 413 });
        },
      }),
    (err) => err instanceof ApiClientError && err.code === "TOO_LARGE",
  );
  assert.equal(sizeAttempts, 1);
});

test("result-cache bounds entries to limit and strips raw email fields", async () => {
  const storage = memoryStorage();
  await putCachedResult(
    storage,
    "msg-1",
    {
      id: "a1",
      created_at: "2026-12-08T00:00:00Z",
      sender_address: "s@example.com",
      subject: "S1",
      risk_score: 10,
      risk_band: "LOW",
      guidance: "G",
      reasons: [{ rank: 1, group: "header", sentence: "R1" }],
      text_preview: "should not be stored",
      headers: { Received: "secret" },
    },
    2,
  );
  await putCachedResult(storage, "msg-2", { id: "a2", risk_score: 50, risk_band: "MEDIUM" }, 2);
  await putCachedResult(storage, "msg-3", { id: "a3", risk_score: 90, risk_band: "HIGH" }, 2);

  assert.equal(await getCachedResult(storage, "msg-1"), null);
  const m2 = await getCachedResult(storage, "msg-2");
  const m3 = await getCachedResult(storage, "msg-3");
  assert.equal(m2.id, "a2");
  assert.equal(m3.id, "a3");
  assert.equal("text_preview" in (await putCachedResult(storage, "msg-2", { id: "a2", text_preview: "x" }, 2)), false);
});
