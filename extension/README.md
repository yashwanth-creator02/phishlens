# PhishLens for Gmail (Chrome Extension)

Manifest V3 Chrome extension for analyzing opened Gmail messages using the existing PhishLens backend (`POST /api/analyses/upload`) without leaving Gmail.

## Install (Developer Mode)

1. Download or clone this repository (or unzip the release archive) so you have the `extension/` folder on disk.
2. Open `chrome://extensions` in desktop Chrome.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `extension/` directory.

Notes:
- `manifest.json` pins the extension ID (`dlcefdefknchibfapcgcgpmmebgjgpce`) with a fixed public `"key"`, so the ID stays consistent across machines.
- Chrome shows a developer-mode extension banner when relaunching the browser; this is expected for unpacked extensions.

## Usage

1. Sign in once on the PhishLens dashboard (`https://phishlens-gules.vercel.app`) using Google, email/password, or a guest session.
2. Open `https://mail.google.com` and open any email message (the panel renders inline below Gmail's AI overview when present, or directly below the email subject header, and never in the inbox list).
3. Click **Analyze**. The extension fetches Gmail's raw original message source and sends it over HTTPS to the PhishLens backend.
4. Review the risk score, band, guidance, and top verified reasons, or click **Open in dashboard** to inspect the full evidence breakdown.

## Privacy & Security Notice (Demo Grade)

- Raw email content leaves your browser **only when you explicitly click Analyze or Re-analyze**, and is sent over HTTPS directly from the extension service worker to the PhishLens API.
- The extension borrows your PhishLens session (access and refresh tokens) from the dashboard's `localStorage` and stores it in `chrome.storage.local` so tokens can refresh automatically. Anyone with local access to that Chrome profile could read stored tokens; use a dedicated demo account and sign out on the dashboard to clear the session.
- Result caching stores only analysis summaries (score, band, guidance, top 5 reason strings, and analysis ID) for up to 50 messages, never raw email bodies.

## Tests

Requires Node 20+:

```powershell
cd extension
npm test
```
