import { API_BASE_URL, UPLOAD_TIMEOUT_MS, WAKING_NOTICE_DELAY_MS } from "./config.js";

const RETRYABLE_CODES = new Set(["UPLOAD_TIMEOUT", "NETWORK_ERROR", "RETRYABLE_SERVER_ERROR"]);

export class ApiClientError extends Error {
  constructor(code, message, status = 0) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
  }
}

async function uploadOnce({ rawEmail, accessToken, apiBaseUrl, fetchFn, timeoutMs }) {
  const form = new FormData();
  form.append("file", new Blob([rawEmail], { type: "message/rfc822" }), "gmail-message.eml");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetchFn(`${apiBaseUrl}/api/analyses/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
      signal: controller.signal,
    });
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new ApiClientError("UPLOAD_TIMEOUT", "The analysis request timed out.");
    }
    throw new ApiClientError("NETWORK_ERROR", "Could not reach the PhishLens server.");
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 401) {
    throw new ApiClientError("SESSION_EXPIRED", "Your session expired. Sign in again on PhishLens.", 401);
  }
  if (res.status === 413) {
    throw new ApiClientError("TOO_LARGE", "This email exceeds the 10 MB upload limit.", 413);
  }
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new ApiClientError("RETRYABLE_SERVER_ERROR", `Server temporarily unavailable (${res.status}).`, res.status);
  }
  if (!res.ok) {
    let detail = `Server returned ${res.status}`;
    try {
      const data = await res.json();
      if (data && typeof data.detail === "string" && data.detail) {
        detail = data.detail;
      }
    } catch {
      /* ignore non-JSON error body */
    }
    throw new ApiClientError("SERVER_ERROR", detail, res.status);
  }

  return res.json();
}

export async function analyzeRawEmail({
  rawEmail,
  accessToken,
  apiBaseUrl = API_BASE_URL,
  fetchFn = fetch,
  timeoutMs = UPLOAD_TIMEOUT_MS,
  wakingDelayMs = WAKING_NOTICE_DELAY_MS,
  retryDelayMs = 1000,
  onWaking,
}) {
  const wakingTimer =
    typeof onWaking === "function" && wakingDelayMs >= 0
      ? setTimeout(() => onWaking(), wakingDelayMs)
      : null;

  try {
    try {
      return await uploadOnce({ rawEmail, accessToken, apiBaseUrl, fetchFn, timeoutMs });
    } catch (err) {
      if (!(err instanceof ApiClientError) || !RETRYABLE_CODES.has(err.code)) {
        throw err;
      }
      if (retryDelayMs > 0) {
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
      return await uploadOnce({ rawEmail, accessToken, apiBaseUrl, fetchFn, timeoutMs });
    }
  } finally {
    if (wakingTimer !== null) clearTimeout(wakingTimer);
  }
}

export async function pingHealth({ apiBaseUrl = API_BASE_URL, fetchFn = fetch, timeoutMs = 15_000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetchFn(`${apiBaseUrl}/api/health`, { method: "GET", signal: controller.signal });
  } catch {
    /* warm-up ping is strictly best-effort */
  } finally {
    clearTimeout(timer);
  }
}
