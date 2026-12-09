# 25 - How PhishLens Works (Plain-English Walkthrough of What Was Built and Why)

This guide explains **what PhishLens actually does and what we actually built and measured**—without jargon or future plans—so anyone new to machine learning or security can follow every step and explain it confidently.

---

## 1. Plain-English Glossary of Every Term Used

| Term | Plain-English Meaning |
|---|---|
| **Feature** | One measurable clue extracted from an email (for example: *"does the link text say paypal.com while pointing to an IP address?"* = `1` or `0`). PhishLens extracts **65 clues** per email. |
| **Tabular ML (Classical ML)** | Algorithms like **XGBoost**, **HistGradientBoosting**, **Random Forest**, **Extra Trees**, and **Logistic Regression** that learn rules directly from a spreadsheet of numbers (our 65 clues per email). They learn from scratch on your dataset. |
| **Base Model (Pretrained Transformer)** | A neural network (like BERT or DeBERTa) that already read billions of English sentences on the internet before you ever touch it. You fine-tune it on raw email text so it understands tone and context, not just keywords. |
| **Train / Validation / Test Split** | Dividing your dataset into three buckets: **Fit/Train** (~70%) teaches the model, **Validation** (~10%) tunes settings and score cutoffs, and **Test** (~20%) checks accuracy on messages the model didn't study. |
| **Grouped Split** | Making sure all emails from the same sender domain (or phishing campaign) land in *either* Train *or* Test—never split across both—so the model cannot "memorize a sender" and cheat on the test. |
| **Out-of-Sample Holdout** | The strictest final exam: emails from a **different person's inbox** (`mailbox-second`) and **future years** (`2024–2025` phishing) that never touched training or validation at all. |
| **Data Leakage (Shortcut)** | When a model accidentally learns an unfair clue about *which dataset* an email came from (e.g., 2008 format vs. 2026 Gmail headers) instead of whether it is actually phishing. |
| **False Positive Rate (FPR)** | Out of all **safe** emails, what fraction were wrongly flagged as suspicious. `FPR = 0.010` means `1%` false alarms (`1` in `100` safe emails flagged). |
| **Domain-Macro FPR** | Computing the false-alarm rate separately for each sender domain (SBI Bank, GitHub, Coursera, etc.) and averaging them equally—so one giant newsletter sender cannot hide high false alarms on smaller bank alerts. |
| **Recall** | Out of all real **phishing** emails, what fraction the model successfully caught. `Recall = 0.732` means `73.2%` of unseen phishing emails were flagged. |
| **Precision** | Out of everything the model flagged as phishing, what fraction were *actually* phishing (as opposed to false alarms). |
| **F1 Score** | One combined score balancing Precision and Recall (`1.0` is perfect). |
| **ROC-AUC & PR-AUC** | How cleanly the model ranks phishing emails *above* safe emails across all possible cutoffs (`1.0` = perfect ranking, `0.5` = coin flip). |
| **Calibration (Isotonic vs. Sigmoid)** | Turning the model's raw score into a true probability (`0%–100%`). **Isotonic** calibration can snap obvious phishing scores flat to `1.000` (destroying ranking detail). **Sigmoid (Platt)** calibration keeps a smooth curve so scores remain distinguishable. |
| **Risk Bands (`LOW / MEDIUM / HIGH`)** | Turning the `0–100` score into three practical user actions: `LOW (0–17)`, `MEDIUM (18–75)`, `HIGH (76–100)`. |
| **SHAP** | A mathematical explanation method (*SHapley Additive exPlanations*) that calculates how much each of the 65 clues pushed the score up (more risky) or down (safer) for one specific email. |
| **Evidence Verification** | PhishLens's safety filter on explanations: even if SHAP says a clue mattered, PhishLens refuses to show that reason to the user unless the parsed email actually contains concrete proof (e.g., the real mismatched URL). |
| **Privacy Audit (`audit_model.py`)** | An automated scan checking that no personal email addresses, sender domains, or rare subject words leaked into the saved model files before publishing. |
| **RDAP** | Modern, structured replacement for WHOIS—a public registry lookup that tells us what date a domain name (like `evil-login.top`) was registered. |

---

## 2. What PhishLens Actually Does Step by Step (When You Analyze One Email)

1. **Parsing (`backend/app/ingestion/email_parser.py`):**
   - Accepts a raw `.eml` upload, an inbound forwarded email (via Cloudflare Worker on `phislens.dpdns.org`), or an email fetched from Gmail by the Chrome extension.
   - Detects whether it was sent **directly**, **forwarded as an `.eml` attachment** (keeps original sender headers), or **forwarded inline** (Gmail/Outlook strips original SPF/DKIM/DMARC headers—so PhishLens marks authentication as *missing*, never *failed*).
   - Never opens, renders, or runs attachments; it only inspects file names, sizes, MIME types, and hashes.

2. **65-Feature Extraction (`backend/app/features/`):**
   - Converts the parsed email into **65 numbers** in six groups:
     1. **Header (13):** SPF/DKIM/DMARC pass/fail/missing, `From` vs `Reply-To`/`Return-Path` mismatch, brand name spoofing in display name, SMTP hop count, sender domain age.
     2. **URL (18):** Number of links, unique domains, link text vs. real destination mismatch, raw IP links, URL shorteners, punycode (`xn--`), subdomain depth, suspicious TLDs, HTTP-only links, landing domain age.
     3. **Text (10):** Urgency words, threat words, credential phrases (*ignoring negated bank tips like "We never ask for your OTP"*), money terms, ALL-CAPS ratios, exclamation marks, readability, length, generic greetings.
     4. **Action (6):** Asks to click, enter credentials, pay money, download files, or reply with info.
     5. **Attachment (8):** Attachment count, risky extensions (`.exe`, `.js`, `.html`), double extensions (`invoice.pdf.exe`), macro Office files (`.xlsm`/`.docm`), MIME mismatch, `.zip`/archives, size.
     6. **Behavioural (10):** Compares against prior *safe* emails from the same sender (new sending domain, changed `Reply-To`, new link domains, unusual urgency, writing-style shift). If fewer than 3 prior safe emails exist, `insufficient_history = 1` and deviation clues stay `0`.

3. **Scoring, Calibration & Bands (`backend/app/ml/registry.py`, `backend/app/scoring/risk_bands.py`):**
   - The active model (`HistGradientBoostingClassifier` in `backend/release/model/`) predicts a raw probability.
   - `SigmoidCalibrator` smooths it to `p_cal` (`0.0–1.0`), multiplied by `100` to get `risk_score`.
   - `risk_band` assigns `LOW (0–17)`, `MEDIUM (18–75)`, or `HIGH (76–100)`.
   - Only `LOW` results update the sender's safe baseline history (so an attacker cannot poison history by sending phishing).

4. **SHAP + Evidence-Verified Reasons (`backend/app/explain/`):**
   - SHAP computes each feature's contribution to that email's score.
   - `reasons.py` turns the top positive clues into plain-English sentences **only if** the parsed email verifies the evidence (for instance, citing the exact mismatched `paypal.com -> 185.44.12.9` link). If a `MEDIUM`/`HIGH` email has no verified single rule, it shows a safe generic fallback instead of making up a reason.

---

## 3. What Actually Happened in Our Data & Training Work (And Why We Took Each Approach)

### Step A: Discovering why 2008 datasets broke on 2026 mail
- Early models trained only on 2003–2008 public corpora (SpamAssassin + CEAS 2008 + Nazario) failed completely on modern 2026 Gmail (`0.999` false-positive rate).
- Why? `scripts/source_leak_test.py` proved that the 65 features could identify *which dataset/era* an email came from with **98.1% accuracy** (`0.999` on format fingerprints). Because 2008 CEAS lacked `Message-ID` and `Received` headers, and 2026 Gmail has modern `SPF/DKIM/DMARC` and HTML newsletters, the model learned *"looks like 2026 = phishing"* or *"has modern HTML = suspicious"*.
- **Decision:** Add real modern legitimate emails (`2020–2025`, holding out `2026+`) alongside the phishing sets, and measure every change on an **unseen second inbox (`mailbox-second`, 3,240 emails)** + **future 2024–2025 Nazario phishing (787 emails)**.

### Step B: Fixing the data-loader bugs before adding a second person's inbox
When preparing to train on a contributor's `.mbox` export, checking `backend/training/train.py` and `corpus.py` revealed three real bugs:
1. `--legit-mailbox` only accepted one folder and crashed (`Path(None)`) if omitted.
2. Passing `.mbox` files via `--legit-dir` skipped Gmail's `Spam / Trash / Sent / Drafts` label filter and falsely marked public mailing lists as private personal data.
3. `evaluate_modern.py` refused to score Nazario 2024–2025 if `phishing-2024.mbox` sat in the same `--phish-dir` folder as pre-2024 training files.
- **Approach taken:** Fixed `train.py`, `corpus.py`, `evaluate_modern.py`, `audit_model.py`, and `release_model.py` with tests, and staged pre-2024 vs. 2024–2025 archives in separate `.tmp/` folders.

### Step C: Adding the friend's `.mbox` and testing `phishing_pot` vs. no-`phishing_pot`
Your friend's export (`All mail Including Spam and Trash-002.mbox`) provided **`13,672` clean safe emails** (`0` overlap with `mailbox-second`, only `1` overlap with `mailbox`). Holding `2026+` out added **`10,436` recent safe emails** (growing modern safe training mail from `1,863` to **`12,299`**).

We ran a controlled experiment comparing both options on the **exact same locked exam sets**:

1. **Candidate 1 (Two mailboxes + `phishing_pot-pre2024`):**
   - Detection on `phishing_pot` 2024–2025 jumped from `71.2%` to **`92.2%`**.
   - **Why we rejected it:** `phishing_pot` honeypot emails have clean automated/newsletter formatting that collided with real student/tech newsletters—flagging `127/134` (`94.8%`) of `nptel.iitm.ac.in` emails, pushing `mailbox-second` false positives *up* (`0.038 -> 0.060`), and dropping Nazario 2024–2025 recall (`0.775 -> 0.696`).
2. **Candidate 2 (Two mailboxes + Nazario/CEAS/419, without `phishing_pot` — Shipped):**
   - False alarms on `mailbox-second` collapsed **7.6x** (`FPR@0.5`: `0.038 -> 0.005`), `communications.sbi.co.in` false alarms fell from **`51/54` to `2/54`**, `slice.bank.in` fell from `10/75` to `3/75`, and `github.com` / `nptel.iitm.ac.in` dropped out of the top false positives completely.
   - Domain-macro FPR dropped **3.9x** (`0.190 -> 0.049`), `ROC-AUC` rose (`0.960 -> 0.973`), and `PR-AUC` rose (`0.887 -> 0.916`).

### Step D: Why we adjusted the risk-band cutoffs from `29 / 70` to `17 / 76`
- Adding `10,436` modern safe emails shifted calibrated probabilities downward (safe mail moved near `0.00–0.01`, while borderline phishing moved to `0.18–0.45`).
- Using the validation set's operating points (`FPR <= 5%` and `FPR <= 1%`), `meta.json` recommended **`LOW <= 17`** and **`HIGH >= 76`**.
- Aligning `config.py`, `.env.example`, `/api/model`, and the frontend UI to `17 / 76` lifted Nazario 2024–2025 band recall from `69.1%` back up to **`73.2%`**, kept `mailbox-second` false alarms at just **`1.0%`** (`33` of `3,240` emails, vs `242` before), achieved **`0.825` combined F1**, **`97.2%` HIGH-tier precision**, and **`0.4%` (`0.004`) band FPR** (`0.001` at `p >= 0.5`) on `2,342` held-out `2026+` emails from the friend's inbox.

### Step E: Why two new feature modules are built in code but kept OFF in production right now
1. **Cached RDAP domain age (`backend/app/features/domain_age.py`):** Implemented with stdlib `urllib.request`, a SQLite TTL cache, private-IP blocking, and `1.5s` timeouts (`PHISHLENS_DOMAIN_AGE_ENABLED=false` by default). Kept off until an offline RDAP cache is pre-warmed and latency-tested on Render's `0.1 CPU` limit—and because running 2026 live RDAP against 2008 dead scam domains during training would create an unfair era leak (`dead = NXDOMAIN = phishing`).
2. **Chronological sender-history replay (`--replay-history` + `inject_profile_spoofs`):** Implemented so multi-year mailboxes can teach the 10 behavioural features without leaking future emails into past ones—and paired with synthetic spoofed phishing on known senders so the model doesn't learn *"known sender = always safe"*. Kept off for the `20261209-s7` release so the two-mailbox cold-start improvement could be measured cleanly first.

### Step F: Why the privacy audit and branch rules matter
- Because personal `.mbox` files were used in training, `scripts/release_model.py` ran `audit_model.py` across **`1,199` sender domains** and **`794` distinctive subject words** from both inboxes, confirming **0 leaked strings** and **0 personal rows** in `background.npy` before saving to `backend/release/model/`.
- And because `main` auto-deploys to Vercel and Render's `512 MB` container, heavy transformer experiments stay strictly on separate branches (`exp/deberta-hybrid`) while `main` keeps the fast, audited `HistGradientBoosting` model.
