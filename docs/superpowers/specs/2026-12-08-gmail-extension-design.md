# PhishLens Gmail Extension Design Specification

Date: 2026-12-08
Status: Proposed design (ready for implementation)
Target branch: `feat/gmail-extension`

## Intent

PhishLens currently ingests emails via web `.eml` upload or inbound forwarding (`u-<token>@phislens.dpdns.org`). This extension adds a third entry point inside desktop Gmail (`mail.google.com`): while reading a message, the user clicks **Analyze**, the extension fetches that email's raw RFC 2822 source through the active Gmail session, posts it to the existing `POST /api/analyses/upload` endpoint, and displays the risk score, band, guidance, and top verified reasons in an inline panel with an **Open in dashboard** link to `/analyses/:id`.

All detection logic remains on the backend. The extension is a thin Manifest V3 client requiring **zero backend changes**.

## Scope

### In scope
- Desktop Chrome on `https://mail.google.com/*`.
- A panel shown only when an email message is open (never in the inbox list).
- Explicit **Analyze** (and **Re-analyze**) click every time; no automatic scanning.
- Panel states for signed-out, ready, analyzing (plus cold-start waking indicator), result (score, band, guidance, top reasons, **Open in dashboard**, **Re-analyze**), fetch failure, analyze/timeout failure, session expired, and >10 MB payload.
- Borrowing the user's signed-in PhishLens dashboard session (`https://phishlens-gules.vercel.app`, plus `http://localhost:5173` in dev).
- Unpacked developer-mode distribution for demo use by a few known evaluators.

### Out of scope
- Inline risk badges next to rows in the Gmail inbox list.
- Automatic background analysis of opened emails.
- Backend deduplication or overwriting repeat analyses (each click creates a new analysis row, matching web uploads).
- Outlook or other mail providers.
- Chrome Web Store publishing.
- Any backend API, schema, or model change.

> Note: The previously deferred **login-redirect fix** (returning a signed-out user to `/analyses/:id` after signing in via email/password, guest, or Google OAuth, with strict internal-path validation) has been implemented separately in `frontend/src/auth.tsx` and `frontend/src/pages/Login.tsx`, so deep links from the extension work cleanly even if the user must sign in first.

## Optimal Technical Decisions

### 1. Service-worker-only backend transport
`backend/app/main.py` configures `CORSMiddleware` with explicit origins (`https://phishlens-gules.vercel.app` and `http://localhost:5173`) and `allow_credentials=True`. Requests from a `mail.google.com` content script would fail CORS. Performing all PhishLens API requests inside the MV3 service worker with `host_permissions` for `https://phishlens-api-6esn.onrender.com/*` (and `http://localhost:8000/*` for local dev) bypasses page-origin CORS without weakening backend CORS rules.

### 2. Long-lived `chrome.runtime.connect` port for analysis
Render's free tier (`0.1 CPU`, sleeps after 15 idle minutes) can take 30-90 seconds for a cold start plus SHAP scoring. One-shot `chrome.runtime.sendMessage` callbacks risk dropping when a request spans tens of seconds.
- Use `chrome.runtime.connect({ name: "phishlens-analyze" })` between the Gmail content script and the service worker.
- Stream explicit progress events (`fetching_source` -> `uploading` -> `waking_server` after 5 s -> `result` / `error`).
- Persist session tokens and cached per-message results in `chrome.storage.local` (never rely solely on service worker globals, which MV3 suspends after ~30 s idle).
- Send a debounced, fire-and-forget `GET /api/health` warm-up ping when an email opens while signed in (at most once every 5 minutes).

### 3. Dashboard session bridge via content script (`localStorage`)
Rather than requiring `externally_connectable` edits in the frontend app or hard-coupling deployments to an extension ID:
- Inject a lightweight content script (`dashboard-bridge.js`) on `https://phishlens-gules.vercel.app/*` and `http://localhost:5173/*`.
- Read Supabase JS v2's persisted session (`sb-vmbtdrmevlovvvfvtqmd-auth-token` in `window.localStorage`), listen for `storage` and window focus/visibility changes, and sync `{ access_token, refresh_token, expires_at, user }` (or `null` on sign-out) to the service worker.
- Works immediately against the live Vercel frontend and avoids cross-machine ID mismatches for evaluators (while still pinning `"key"` in `manifest.json` so storage and extension ID stay deterministic).

### 4. Supabase token refresh mutex and rotation safety
Supabase rotates refresh tokens on use. Holding the same `refresh_token` in both an open dashboard tab and the extension risks `Invalid Refresh Token: Already Used` if both refresh concurrently or out of order.
- Serialize all refreshes in the service worker behind a single in-flight promise (`refreshPromise`) calling `POST https://vmbtdrmevlovvvfvtqmd.supabase.co/auth/v1/token?grant_type=refresh_token` with the public Supabase `apikey` header (no `@supabase/supabase-js` bundle needed in the worker).
- Immediately overwrite `chrome.storage.local` with the newly returned `access_token`, `refresh_token`, and `expires_at`.
- Whenever the dashboard tab is open or focused, `dashboard-bridge.js` pushes any newer session from `localStorage` to `chrome.storage.local`.
- If refresh fails (`400`/`401`), clear the stored extension session and transition the panel to `session_expired` with a **Sign in on PhishLens** link.

### 5. Original email source fetch (`view=om`) with isolated DOM adapter
- Isolate Gmail DOM detection (`MutationObserver` + hash/URL change listener) and `ik`/message-ID extraction in `gmail-detector.js` so Gmail UI class changes only affect one module.
- Fetch Gmail's "Show original" source (`view=om`) using the active Gmail session (`credentials: "include"`), unwrap the raw RFC 2822 message (preserving `Authentication-Results`, `Received`, `From`, `Subject`, and MIME parts so the backend takes the `direct` parse path), and validate non-empty headers before upload.
- Enforce `MAX_MESSAGE_BYTES` (`10 * 1024 * 1024` bytes) client-side before upload so >10 MB emails fail immediately with `too_large`.
- Keep the Gmail API (`gmail.readonly`) documented as the fallback if Gmail changes `view=om` behavior; do not scrape visible DOM text silently as a substitute because missing headers degrade detection and diverge from dashboard uploads.

### 6. Shadow DOM panel and honest risk presentation
- Render the injected Gmail UI inside an isolated Shadow DOM (`attachShadow({ mode: "open" })`) so Gmail stylesheets cannot break layout and panel styles cannot leak into Gmail.
- Render every dynamic field (`sender_address`, `subject`, `guidance`, `reasons[].sentence`) using `textContent` only—never `innerHTML`—because analyzed emails are untrusted input.
- Respect PhishLens calibration rules (`AGENTS.md` / `backend/app/scoring/risk_bands.py`): never label `LOW` as "safe"; display `risk_band`, `risk_score`, and the backend's `guidance` string, and frame `HIGH` as strong phishing indicators rather than fine-grained score precision.

## Data Flow

1. User opens an email in Gmail -> `gmail-detector.js` detects the active message ID and extracts `(ik, messageId)`.
2. `content.js` mounts/updates the Shadow DOM panel; if signed in, checks `chrome.storage.local` for a cached result for that message ID and triggers a debounced `GET /api/health` warm-up ping.
3. User clicks **Analyze** (or **Re-analyze**) -> `content.js` extracts the raw RFC 2822 message (or sends message locator to background), checks `<= 10 MB`, and opens a `phishlens-analyze` port to `background.js`.
4. `background.js` ensures a fresh Supabase `access_token` (refreshing if `expires_at` is within 60 s), `POST`s `multipart/form-data` (`file=@email.eml`, `type=message/rfc822`) to `/api/analyses/upload` with an `AbortController` timeout (e.g. `90s`) and one retry on transient network/`502`/`503`/`504` failure.
5. On `200 OK`, `background.js` stores the summary result under a bounded per-message cache (last 50 message IDs, metadata/result only—never raw email bodies) and streams `result` to the panel.
6. Panel shows score, band, guidance, up to 5 verified reasons, **Open in dashboard** (`https://phishlens-gules.vercel.app/analyses/<id>`), and **Re-analyze**.

## Security & Privacy Summary

- **Permissions:** `storage` only; `host_permissions` restricted to `https://mail.google.com/*`, `https://phishlens-api-6esn.onrender.com/*`, `https://vmbtdrmevlovvvfvtqmd.supabase.co/*`, `https://phishlens-gules.vercel.app/*` (plus `http://localhost:5173/*` and `http://localhost:8000/*` for local dev).
- **Explicit transmission:** Raw email content leaves the browser only when **Analyze** or **Re-analyze** is clicked, over HTTPS only. A visible privacy line in the ready state states this plainly.
- **No secrets in extension:** Only the public Supabase anon key is used for token refresh; `WEBHOOK_SECRET` and `service_role` keys remain strictly server-side.
- **Demo token caveat:** Storing `refresh_token` in `chrome.storage.local` is appropriate for a small known-user demo, not hardened multi-tenant production (where a revocable per-extension token exchange would replace storing the full dashboard refresh token).

## Verification & Demo Packaging

- **Automated unit tests (Vitest / Node):** Raw `view=om` HTML-to-RFC-2822 extraction, 10 MB size guard, token expiry + refresh-mutex deduplication, retry classification (`401`/`413` no-retry vs `503`/timeout single retry), and panel state machine.
- **Manual E2E checklist:** Signed-out prompt -> Google + email/password + guest bridge -> plain/HTML/attachment/thread emails matching dashboard upload scores -> cold-start waking state -> forced timeout + retry -> expired token auto-refresh -> broken refresh prompt -> >10 MB error -> **Open in dashboard** deep link.
- **Demo options:**
  - *Option A (Primary):* Load unpacked on presenter's Chrome against a prepared demo Gmail account and warmed Render backend.
  - *Option B (Evaluator self-install):* Publish zipped `extension/` with pinned `"key"`, 4-step `chrome://extensions` Developer Mode load instructions, and privacy notice.
