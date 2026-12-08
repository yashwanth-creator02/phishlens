import { ApiClientError, analyzeRawEmail, pingHealth } from "./api-client.js";
import { createAuthManager } from "./auth-manager.js";
import { DASHBOARD_BASE_URL, WARMUP_COOLDOWN_MS } from "./config.js";
import { extractRawEmail, validateMessageSize } from "./raw-email.js";
import { clearResultCache, getCachedResult, putCachedResult } from "./result-cache.js";

const WARMUP_KEY = "phishlens_last_warmup_at";

const storage = {
  get: (key) => chrome.storage.local.get(key),
  set: (obj) => chrome.storage.local.set(obj),
  remove: (key) => chrome.storage.local.remove(key),
};

const authManager = createAuthManager({ storage });

async function handleSyncSession(nextSession) {
  const prev = await authManager.getSession();
  const saved = await authManager.setSession(nextSession);
  const prevUser = prev?.user?.id || "";
  const nextUser = saved?.user?.id || "";
  if (!saved || (prevUser && nextUser && prevUser !== nextUser)) {
    await clearResultCache(storage);
  }
}

async function handleWarmup() {
  const session = await authManager.getSession();
  if (!session) return;
  const data = await storage.get(WARMUP_KEY);
  const lastAt = Number(data?.[WARMUP_KEY] || 0);
  const now = Date.now();
  if (now - lastAt < WARMUP_COOLDOWN_MS) return;
  await storage.set({ [WARMUP_KEY]: now });
  void pingHealth();
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (!message || typeof message !== "object") {
      sendResponse({ ok: false });
      return;
    }

    if (message.type === "PHISHLENS_SYNC_SESSION") {
      await handleSyncSession(message.session);
      sendResponse({ ok: true });
      return;
    }

    if (message.type === "PHISHLENS_GET_STATE") {
      const session = await authManager.getSession();
      const cachedResult = session && message.messageId
        ? await getCachedResult(storage, message.messageId)
        : null;
      sendResponse({
        ok: true,
        signedIn: Boolean(session),
        userEmail: session?.user?.email || "",
        cachedResult,
        dashboardBaseUrl: DASHBOARD_BASE_URL,
      });
      return;
    }

    if (message.type === "PHISHLENS_WARMUP") {
      await handleWarmup();
      sendResponse({ ok: true });
      return;
    }

    sendResponse({ ok: false });
  })().catch(() => {
    sendResponse({ ok: false });
  });
  return true;
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== "phishlens-analyze") return;
  let disconnected = false;
  port.onDisconnect.addListener(() => {
    disconnected = true;
  });

  const emit = (payload) => {
    if (!disconnected) {
      try {
        port.postMessage(payload);
      } catch {
        disconnected = true;
      }
    }
  };

  port.onMessage.addListener((message) => {
    if (!message || message.type !== "ANALYZE") return;
    (async () => {
      let rawEmail;
      try {
        rawEmail = extractRawEmail(message.rawPayload);
      } catch {
        emit({ stage: "error", code: "FETCH_FAILED", message: "Could not read the original email source from Gmail." });
        return;
      }

      const sizeCheck = validateMessageSize(rawEmail);
      if (!sizeCheck.ok) {
        emit({ stage: "error", code: "TOO_LARGE", message: "This email exceeds the 10 MB upload limit." });
        return;
      }

      let accessToken;
      try {
        accessToken = await authManager.getValidAccessToken();
      } catch (err) {
        const code = err.message === "SESSION_MISSING" ? "SIGNED_OUT"
          : err.message === "SESSION_EXPIRED" ? "SESSION_EXPIRED"
          : "ANALYZE_FAILED";
        emit({ stage: "error", code, message: "Sign in to PhishLens on the dashboard to analyze emails." });
        return;
      }

      emit({ stage: "uploading" });
      const runUpload = (token) =>
        analyzeRawEmail({
          rawEmail,
          accessToken: token,
          onWaking: () => emit({ stage: "waking_server" }),
        });

      try {
        let detail;
        try {
          detail = await runUpload(accessToken);
        } catch (err) {
          if (err instanceof ApiClientError && err.code === "SESSION_EXPIRED") {
            const refreshed = await authManager.getValidAccessToken({ forceRefresh: true });
            detail = await runUpload(refreshed);
          } else {
            throw err;
          }
        }
        const summary = await putCachedResult(storage, message.messageId, detail);
        emit({ stage: "result", result: summary || detail });
      } catch (err) {
        const code =
          err instanceof ApiClientError && err.code === "TOO_LARGE" ? "TOO_LARGE"
            : err instanceof ApiClientError && err.code === "SESSION_EXPIRED" ? "SESSION_EXPIRED"
            : err?.message === "SESSION_EXPIRED" || err?.message === "SESSION_MISSING" ? "SESSION_EXPIRED"
            : "ANALYZE_FAILED";
        emit({
          stage: "error",
          code,
          message: err?.message || "Could not analyze this email right now.",
        });
      }
    })();
  });
});
