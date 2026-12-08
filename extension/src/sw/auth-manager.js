import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

export const SESSION_STORAGE_KEY = "phishlens_session";
const REFRESH_BUFFER_SECONDS = 60;

export function normalizeSession(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.access_token !== "string" || !raw.access_token) return null;
  if (typeof raw.refresh_token !== "string" || !raw.refresh_token) return null;
  const expiresAt = Number(raw.expires_at);
  return {
    access_token: raw.access_token,
    refresh_token: raw.refresh_token,
    expires_at: Number.isFinite(expiresAt) ? expiresAt : 0,
    user: raw.user && typeof raw.user === "object"
      ? { id: raw.user.id || "", email: raw.user.email || "" }
      : null,
  };
}

export function createAuthManager({
  storage,
  fetchFn = fetch,
  nowSec = () => Math.floor(Date.now() / 1000),
  supabaseUrl = SUPABASE_URL,
  supabaseAnonKey = SUPABASE_ANON_KEY,
}) {
  let refreshPromise = null;

  async function getSession() {
    const data = await storage.get(SESSION_STORAGE_KEY);
    return normalizeSession(data?.[SESSION_STORAGE_KEY]);
  }

  async function setSession(raw) {
    const normalized = normalizeSession(raw);
    if (!normalized) {
      await storage.remove(SESSION_STORAGE_KEY);
      return null;
    }
    await storage.set({ [SESSION_STORAGE_KEY]: normalized });
    return normalized;
  }

  async function refreshSession(current) {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      let res;
      try {
        res = await fetchFn(`${supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: supabaseAnonKey,
          },
          body: JSON.stringify({ refresh_token: current.refresh_token }),
        });
      } catch (err) {
        throw new Error("REFRESH_UNAVAILABLE", { cause: err });
      }

      if (res.status === 400 || res.status === 401 || res.status === 403) {
        await storage.remove(SESSION_STORAGE_KEY);
        throw new Error("SESSION_EXPIRED");
      }
      if (!res.ok) {
        throw new Error("REFRESH_UNAVAILABLE");
      }

      const payload = await res.json();
      const next = normalizeSession({
        ...payload,
        expires_at: payload.expires_at ?? (payload.expires_in ? nowSec() + Number(payload.expires_in) : 0),
        user: payload.user ?? current.user,
      });
      if (!next) {
        await storage.remove(SESSION_STORAGE_KEY);
        throw new Error("SESSION_EXPIRED");
      }
      await storage.set({ [SESSION_STORAGE_KEY]: next });
      return next.access_token;
    })();

    try {
      return await refreshPromise;
    } finally {
      refreshPromise = null;
    }
  }

  async function getValidAccessToken({ forceRefresh = false } = {}) {
    const current = await getSession();
    if (!current) {
      throw new Error("SESSION_MISSING");
    }
    if (!forceRefresh && current.expires_at - nowSec() > REFRESH_BUFFER_SECONDS) {
      return current.access_token;
    }
    return refreshSession(current);
  }

  return {
    getSession,
    setSession,
    getValidAccessToken,
  };
}
