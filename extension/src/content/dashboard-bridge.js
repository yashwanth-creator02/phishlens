(() => {
  const SUPABASE_STORAGE_KEY = "sb-vmbtdrmevlovvvfvtqmd-auth-token";
  let lastFingerprint = null;

  function readSession() {
    try {
      const raw = window.localStorage.getItem(SUPABASE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      if (!parsed.access_token || !parsed.refresh_token) return null;
      return {
        access_token: parsed.access_token,
        refresh_token: parsed.refresh_token,
        expires_at: parsed.expires_at ?? 0,
        user: parsed.user
          ? { id: parsed.user.id || "", email: parsed.user.email || "" }
          : null,
      };
    } catch {
      return null;
    }
  }

  function syncSession(force = false) {
    const session = readSession();
    const fingerprint = session ? `${session.access_token}:${session.refresh_token}` : "signed_out";
    if (!force && fingerprint === lastFingerprint) return;
    lastFingerprint = fingerprint;
    try {
      chrome.runtime.sendMessage({ type: "PHISHLENS_SYNC_SESSION", session }, () => {
        // Ignore transient service worker wake errors.
        void chrome.runtime.lastError;
      });
    } catch {
      /* extension context invalidated */
    }
  }

  syncSession(true);

  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === SUPABASE_STORAGE_KEY) {
      syncSession(true);
    }
  });
  window.addEventListener("focus", () => syncSession(false));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncSession(false);
  });

  // Catch same-tab Supabase session writes (e.g. sign-in / sign-out / refresh) where storage event does not fire.
  window.setInterval(() => syncSession(false), 3000);
})();
