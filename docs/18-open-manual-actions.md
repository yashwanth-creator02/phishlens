# Open manual actions

Everything below needs **you**, because it needs an account, a dashboard click, or a password that the agent cannot
read. Each item states what to do, the exact values to paste, how to know it worked, and what the agent does next.

Rules for this file:

- The agent keeps it current: an item is deleted the moment it is done, not marked complete.
- Last reviewed: 2026-11-13.
- If an item is blocked on the agent instead of you, it does not belong here; it belongs in the project log.

---

## 1. Test against a non-Gmail provider mailbox (e.g., Microsoft 365 / Exchange)

*(Status: Two independent Gmail exports in training + `friend_002` 2026+ and `mailbox-second` evaluated; non-Gmail provider export still deferred)*

**Why:** adding a second person's Gmail export (`10,436` pre-2026 messages in `backend/data/raw/legit-mailboxes/`, `12,299` pre-2026 mailbox messages total) dropped `mailbox-second` (`3,240` unseen messages) false-positive rate on `hist_gradient_boosting-corpus-20261209-s7` to `0.005` at `p >= 0.50`, `0.010` at the aligned `17/76` band boundary, and `0.049` domain-macro (`0.004` / `0.017` domain-macro on `2,342` held-out 2026+ messages from `friend_002`). Because all three mailboxes are Gmail Takeout archives, cross-provider generalization (Outlook/Exchange/corporate mail) remains untested.

**Steps:** obtain an independent second mailbox export. The cleanest route is to run the extraction script locally and produce only the feature CSV, never raw emails:

1. In Google Takeout or another provider export, select **Mail only** (not Spam or Trash) and place the `.mbox` in
   `backend/data/raw/mailbox-second/` - that directory is gitignored, and it must never be committed.
2. Or run the extraction locally and save only the CSV:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m training.profile_corpus --mailbox <path-to-export> --out <feature-csv>
   ```
   The CSV has one row per message and 65 numbers per row. It contains no text, no addresses and no subjects.

**This data never enters training.** It is strictly a holdout test set, used once.

**Done when:** the folder `backend/data/raw/mailbox-second/` has the non-Gmail export (and any contributor Gmail exports are placed in `backend/data/raw/legit-mailboxes/`), so you can retrain with the upgraded multi-mailbox + sender-history pipeline:

```powershell
cd backend
.\.venv\Scripts\python.exe -m training.train `
  --source corpus `
  --phish-dir ..\.tmp\nazario-train-pre2024 data\raw\kaggle\ceas08\phishing data\raw\kaggle\nigerian-fraud\phishing `
  --legit-dir data\raw\spamassassin\easy_ham data\raw\spamassassin\hard_ham data\raw\kaggle\ceas08\legitimate data\raw\kaggle\spamassassin-kaggle\legitimate `
  --legit-mailbox data\raw\mailbox data\raw\legit-mailboxes `
  --legit-until 2026-01-01 --replay-history --calibration sigmoid --split temporal --seeds 7,8,9

.\.venv\Scripts\python.exe -m training.evaluate_modern `
  --model models\<candidate-tag> `
  --mailbox data\raw\mailbox-second `
  --phish-dir ..\.tmp\nazario-holdout-2024-2025 `
  --phish-since 2024-01-01 --phish-until 2026-01-01 `
  --replay-history --out reports\modern-candidate
```

*(Add `--public-legit-mbox` if `--legit-dir` includes public mailing-list `.mbox` archives such as Apache, Kernel, or IETF, and pass every personal mailbox path to `scripts/release_model.py --mailbox ... --allow-personal-data` before publishing.)*

---

## Already handled - do not redo

- **Gmail Chrome extension (`extension/`)**: Verified live in desktop Chrome against `mail.google.com` and `https://phishlens-gules.vercel.app` (inline full-width Shadow DOM panel below AI overview / subject header, `view=om` source fetch, dashboard session bridge, and `/analyses/:id` deep link).

- **Inbound Email Forwarding via Cloudflare & Worker**: Domain `phislens.dpdns.org` delegated to Cloudflare DNS, Email Routing catch-all configured to Worker `phishlens-inbound`, forwarding raw emails with `X-Recipient` and `X-Webhook-Secret` to Render API `/api/webhooks/inbound`. `GET /api/forwarding` returns `alias_domain: "phislens.dpdns.org"` and `inbound_configured: true`. Documented in `docs/23-cloudflare-email-forwarding.md`.
- **Docker Desktop & WSL2 Engine**: Windows host restarted and verified. Docker engine is running; local `docker build -f backend/Dockerfile -t phishlens-api backend` builds cleanly, and the containerized model loads and serves the 65-feature release model. Line endings in `entrypoint.sh` enforced as LF via `.gitattributes`.
- **Phishing Pot Licence Terms (CC BY-NC 4.0)**: Acceptance confirmed by owner on 2026-11-13 for academic non-commercial research use; recorded in `docs/datasets/README.md`.
- **Google OAuth Sign-In**: Client ID and secret created in Google Cloud Console with authorized origins (`https://phishlens-gules.vercel.app`, `http://localhost:5173`) and redirect URI (`https://vmbtdrmevlovvvfvtqmd.supabase.co/auth/v1/callback`), and configured in Supabase Auth.
- **Anonymous Sign-in**: Enabled in Supabase Auth dashboard; guest authentication is active on the login page.
- **The signed-in Playwright journey runs against production.** Both E2E tests pass against the live URL with an
  account you supply (`npm run test:e2e`).
- Hugging Face is ruled out as a backend host (HTTP 402 on free tiers); Render free tier web service via `render.yaml` serves the backend.
- Vercel project `phishlens` serves https://phishlens-gules.vercel.app with automatic git deploy.
- Supabase project `vmbtdrmevlovvvfvtqmd` is active with RLS and schemas applied.
- **The released model is in `backend/release/model/`** (`xgboost-corpus-20261112-s7`). It passed the privacy audit with 0 findings and 0 personal rows in the SHAP background sample.
- **Backend is live on Render** (`phishlens-api`) at https://phishlens-api-6esn.onrender.com.
- **Frontend is wired to it**: Vercel `VITE_API_BASE_URL` points to the Render host.
- Render MCP is installed globally and verified working.
- **Supabase Auth is configured**: Confirm email is enabled; confirmed accounts receive aliases via `GET /api/me/alias`.
- **Forwarding status published**: `GET /api/forwarding` accurately returns inbound configuration status.
