# PhishLens Gmail Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an unpacked Manifest V3 Chrome extension in `extension/` that analyzes the currently opened Gmail message via the existing PhishLens backend (`POST /api/analyses/upload`) and displays the score, band, guidance, top verified reasons, and an **Open in dashboard** link inside Gmail.

**Architecture:** A Gmail content script (`gmail-detector.js` + `panel.js` + `content.js`) detects open messages, renders an isolated Shadow DOM panel (`textContent` only), and communicates over a `chrome.runtime.connect` port with the MV3 service worker (`background.js`). A dashboard content script (`dashboard-bridge.js`) syncs Supabase auth tokens from `localStorage` to `chrome.storage.local`; `background.js` owns token refresh (serialized via a single-flight mutex), debounced warm-up pings (`GET /api/health`), and authenticated uploads.

**Tech Stack:** Chrome Extension Manifest V3 (ES modules / vanilla JS, zero runtime dependencies), Shadow DOM, Vitest (for pure unit tests of parsing, size checks, refresh mutex, and state transitions).

**Spec:** `docs/superpowers/specs/2026-12-08-gmail-extension-design.md`

## Global Constraints

- Zero backend changes (`backend/` remains untouched).
- Zero emojis in code, comments, UI copy, logs, docs, or commit messages.
- All backend HTTP calls (`GET /api/health`, `POST /api/analyses/upload`) must originate from `extension/src/background.js`, never from content scripts.
- Render all dynamic email/analysis fields via `textContent` (never `innerHTML`) inside a Shadow DOM root.
- Never present `LOW` risk as "safe"; reuse the backend's `risk_band`, `risk_score`, and `guidance` copy.
- Enforce the `10 * 1024 * 1024` byte (`10 MB`) cap client-side before upload as well as handling HTTP `413`.
- Work on branch `feat/gmail-extension` (never commit directly to `main`).
- Do not reference icon files in `manifest.json` unless real `16x16`, `48x48`, `128x128` PNG files exist on disk.

## Review Focus

- **Gmail `view=om` response variations:** Gmail's "Show original" response may be an HTML document containing `<pre class="raw_message_text">` (with HTML entities) or raw RFC 2822 text depending on endpoint parameters; parser must handle both and reject empty/HTML-shell-only payloads cleanly.
- **Supabase refresh-token rotation race:** Concurrent **Analyze** clicks near token expiry must await a single in-flight `refreshPromise` so the rotated `refresh_token` is never reused twice.
- **Render free-tier cold starts (30-90s):** Port-based status streaming must show the `"Server may be waking up..."` transition after `5s`, apply a generous timeout (`90s`), retry once on network/`502`/`503`/`504`, and never leave the panel stuck in a spinner.
- **MV3 service worker sleep:** Session state, warm-up timestamps, and the bounded per-message result cache (`<= 50` entries, no raw email bodies) must live in `chrome.storage.local`, not module-level memory.
- **Gmail SPA navigation & thread switches:** Switching between inbox list, thread A, and thread B without full page reloads must cleanly remove, reset, or update the Shadow DOM panel without duplicate panels or stale results from the previous message.

---

### Task 0: Branch Setup and Live Gmail `view=om` Spike

**Files:**
- Create: `extension/` (scaffolded in Task 1)

- [ ] **Step 1:** Create branch `feat/gmail-extension` from `main` (after `fix/login-redirect` is merged or branched as appropriate).
- [ ] **Step 2:** Verify in desktop Chrome on a demo Gmail account how `view=om` is fetched from an opened message:
  - Identify the reliable `ik` token source and open-message ID attribute (`data-legacy-message-id` / `data-message-id` / URL `#.../<id>`).
  - Verify raw RFC 2822 output on 4 real messages: plain text, HTML, with attachments, and a multi-message thread.
- [ ] **Step 3:** Time one real cold start against `https://phishlens-api-6esn.onrender.com/api/health` and `POST /api/analyses/upload` to confirm the `90s` timeout and `5s` waking-message threshold.

---

### Task 1: MV3 Manifest, Pure Helpers, and Unit Test Harness

**Files:**
- Create: `extension/manifest.json`
- Create: `extension/package.json`
- Create: `extension/src/config.js`
- Create: `extension/src/raw-email.js`
- Create: `extension/tests/raw-email.test.js`

**Interfaces:**
- Produces in `extension/src/config.js`:
  - `API_BASE_URL`, `DASHBOARD_BASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_STORAGE_KEY`
  - `MAX_MESSAGE_BYTES = 10 * 1024 * 1024`
  - `UPLOAD_TIMEOUT_MS = 90_000`, `WAKING_NOTICE_DELAY_MS = 5_000`, `WARMUP_COOLDOWN_MS = 300_000`
- Produces in `extension/src/raw-email.js`:
  - `extractRawEmail(payload: string): string` — extracts/unescapes RFC 2822 source from raw text or Gmail's `view=om` HTML wrapper; throws `Error("EMPTY_SOURCE")` or `Error("INVALID_SOURCE")` if headers are missing.
  - `validateMessageSize(raw: string, maxBytes?: number): { ok: true, byteLength: number } | { ok: false, byteLength: number }`

- [ ] **Step 1:** Write failing unit tests in `extension/tests/raw-email.test.js` covering:
  - Plain RFC 2822 pass-through (`From: ...`, `Subject: ...`).
  - Gmail HTML wrapper (`<pre id="raw_message_text">...</pre>` / HTML entities like `&lt;`, `&gt;`, `&amp;`) unescaping.
  - Rejection of empty body or non-email HTML login redirect.
  - `validateMessageSize` passing at `<= 10 MB` and failing above `10 * 1024 * 1024` UTF-8 bytes.
- [ ] **Step 2:** Run `cd extension; npm test` and verify tests fail before implementation.
- [ ] **Step 3:** Implement `extension/manifest.json`, `extension/package.json` (Vitest devDependency only), `extension/src/config.js`, and `extension/src/raw-email.js`.
- [ ] **Step 4:** Run `cd extension; npm test` and verify all tests pass.
- [ ] **Step 5:** Commit Task 1 (`chore(extension): add MV3 manifest and raw-email helper`).

---

### Task 2: Dashboard Session Bridge & Service Worker Auth Manager

**Files:**
- Create: `extension/src/auth-manager.js`
- Create: `extension/src/dashboard-bridge.js`
- Create: `extension/tests/auth-manager.test.js`

**Interfaces:**
- Produces in `extension/src/auth-manager.js`:
  - `createAuthManager({ storage, fetchFn, supabaseUrl, supabaseAnonKey })`
  - `getSession(): Promise<StoredSession | null>`
  - `setSession(session: StoredSession | null): Promise<void>`
  - `getValidAccessToken(): Promise<string>` — returns cached token if `expires_at - now > 60`, otherwise runs single-flight refresh; throws `Error("SESSION_MISSING")` or `Error("SESSION_EXPIRED")` (and clears storage on `400`/`401`).
- Consumes in `extension/src/dashboard-bridge.js`:
  - Reads `localStorage.getItem(SUPABASE_STORAGE_KEY)` on load, `storage` events, and `visibilitychange`/`focus`, sending `{ type: "PHISHLENS_SYNC_SESSION", session }` via `chrome.runtime.sendMessage`.

- [ ] **Step 1:** Write failing unit tests in `extension/tests/auth-manager.test.js` for:
  - Missing session -> `SESSION_MISSING`.
  - Valid non-expiring token returned without network call.
  - Expiring token triggers one refresh POST even with 3 concurrent `getValidAccessToken()` calls (mutex check) and saves rotated `refresh_token`.
  - Failed refresh (`400`/`401`) clears stored session and throws `SESSION_EXPIRED`.
- [ ] **Step 2:** Run `cd extension; npm test` to confirm failure.
- [ ] **Step 3:** Implement `extension/src/auth-manager.js` and `extension/src/dashboard-bridge.js`.
- [ ] **Step 4:** Run `cd extension; npm test` to confirm pass.
- [ ] **Step 5:** Commit Task 2 (`feat(extension): add dashboard session bridge and token refresh`).

---

### Task 3: Service Worker Upload Client, Retry Logic, and Message Cache

**Files:**
- Create: `extension/src/api-client.js`
- Create: `extension/src/result-cache.js`
- Create: `extension/src/background.js`
- Create: `extension/tests/api-client.test.js`

**Interfaces:**
- Produces in `extension/src/api-client.js`:
  - `analyzeRawEmail({ rawEmail, accessToken, apiBaseUrl, fetchFn, timeoutMs, onWaking }): Promise<AnalysisDetail>`
  - Retries **once** on network error or HTTP `502`/`503`/`504`; never retries `400`/`401`/`413`/`422`; maps `401` -> `SESSION_EXPIRED`, `413` -> `TOO_LARGE`.
- Produces in `extension/src/result-cache.js`:
  - `getCachedResult(storage, messageId)` and `putCachedResult(storage, messageId, summary)` (bounded LRU max `50` entries; stores only `{ id, risk_score, risk_band, guidance, reasons, created_at }`, never raw email bodies).
- Produces in `extension/src/background.js`:
  - `chrome.runtime.onMessage` handler for `PHISHLENS_SYNC_SESSION`, `PHISHLENS_GET_STATE`, `PHISHLENS_WARMUP`.
  - `chrome.runtime.onConnect` (`"phishlens-analyze"`) port handler streaming `{ stage: "uploading" | "waking_server" | "result" | "error", ... }`.

- [ ] **Step 1:** Write failing unit tests in `extension/tests/api-client.test.js` covering:
  - Successful multipart upload (`file` field, Bearer token).
  - Single retry on `503` -> succeeds on attempt 2.
  - No retry on `401` (`SESSION_EXPIRED`) or `413` (`TOO_LARGE`).
  - `onWaking` callback fires after delay on slow response and cleans up timer on completion.
  - Bounded `result-cache.js` evicts oldest entry past 50 items and stores no raw email body.
- [ ] **Step 2:** Run `cd extension; npm test` to confirm failure.
- [ ] **Step 3:** Implement `api-client.js`, `result-cache.js`, and `background.js`.
- [ ] **Step 4:** Run `cd extension; npm test` to confirm pass.
- [ ] **Step 5:** Commit Task 3 (`feat(extension): add service worker upload client and result cache`).

---

### Task 4: Isolated Gmail Detector, Shadow DOM Panel UI, and Content Script

**Files:**
- Create: `extension/src/gmail-detector.js`
- Create: `extension/src/panel.js`
- Create: `extension/src/content.js`
- Create: `extension/tests/panel-state.test.js`

**Interfaces:**
- Produces in `extension/src/gmail-detector.js`:
  - `observeOpenMessage(onChange: (msg: { messageId: string, ik: string, accountIndex: string } | null) => void): () => void`
  - `fetchOriginalMessage(msg): Promise<string>`
- Produces in `extension/src/panel.js`:
  - `createPanelHost()`: mounts Shadow DOM container with strict `textContent` rendering for all 8 states (`signed_out`, `ready`, `analyzing`, `analyzing_waking`, `result`, `fetch_failed`, `analyze_failed`, `session_expired`, `too_large`).
  - Result view shows `risk_score`, `risk_band`, `guidance`, up to 5 `reasons[].sentence` items, **Open in dashboard** link (`${DASHBOARD_BASE_URL}/analyses/${id}`), and **Re-analyze** button.

- [ ] **Step 1:** Write unit tests in `extension/tests/panel-state.test.js` verifying every state transition and verifying HTML-like characters (`<img onerror=...>`) in `subject` / `reasons` render safely as literal text without injecting DOM nodes.
- [ ] **Step 2:** Implement `gmail-detector.js`, `panel.js`, and `content.js`.
- [ ] **Step 3:** Run `cd extension; npm test` and verify all extension tests pass.
- [ ] **Step 4:** Load `extension/` unpacked in Chrome (`chrome://extensions`), verify open/switch/close message detection, signed-out prompt, live analysis, and dashboard deep link.
- [ ] **Step 5:** Commit Task 4 (`feat(extension): add Gmail detector and Shadow DOM panel`).

---

### Task 5: End-to-End Verification, Documentation, and Demo Packaging

**Files:**
- Create: `extension/README.md`
- Modify: `README.md`
- Modify: `docs/04-architecture.md`
- Modify: `docs/03-plan-and-roadmap.md`

- [ ] **Step 1:** Run the full Section 11 manual checklist in Chrome against the live Vercel + Render deployment:
  - Fresh install signed out -> sign in with Google -> sign in with email/password.
  - Plain, HTML, attachment-heavy, and thread emails; compare scores and reasons with uploading the same `.eml` on the web dashboard.
  - Cold-start waking state, forced timeout retry, expired access token auto-refresh, broken refresh prompt, >10 MB payload, **Re-analyze**, and **Open in dashboard** (both signed in and signed out).
- [ ] **Step 2:** Write `extension/README.md` with 4-step unpacked installation instructions, pinned extension ID note, developer-mode warning note, and plain-language privacy notice.
- [ ] **Step 3:** Update `README.md`, `docs/04-architecture.md`, and `docs/03-plan-and-roadmap.md`.
- [ ] **Step 4:** Verify `cd backend; .\.venv\Scripts\python.exe -m pytest -q`, `cd frontend; npm test && npm run build`, and `cd extension; npm test` all pass.
- [ ] **Step 5:** Package `extension/` into a release zip (for Option B) and prepare the demo Gmail account with sample emails (for Option A).
