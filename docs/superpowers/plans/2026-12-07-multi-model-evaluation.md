# Multi-Model Training, Evaluation, and Model Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Train and evaluate all five candidate classifiers (`logistic_regression`, `random_forest`, `extra_trees`, `hist_gradient_boosting`, `xgboost`) plus the URL-only baseline on the primary-mailbox + public corpus split, measure out-of-sample generalization on the isolated second mailbox (`backend/data/raw/mailbox-second/`), and expose every candidate's full metrics and ensemble summary in `GET /api/model` and `frontend/src/pages/Model.tsx`.

**Architecture:** Training fits and calibrates all five candidates on a 70% fit / 10% validation / 20% test group split, recording per-candidate test metrics, ensemble aggregates (`mean`, `median`, `vote`), and an exact McNemar test in `meta.json`. Serving and `backend/release/model/` remain a single best classifier with one calibrator and one SHAP path so latency, memory (< 512 MB Render cap), and evidence-verified explanations stay unchanged. The API and React Model Card expose all five candidates, the evaluation-only ensemble summary, and out-of-sample measurements side by side.

**Tech Stack:** Python 3.11+, scikit-learn, XGBoost, FastAPI, Pydantic v2, React 18, TypeScript, Vitest, Pytest.

**Spec:** `docs/superpowers/specs/2026-12-07-multi-model-evaluation-design.md`

## Global Constraints

- Serving remains a single model (`release/model/` keeps `model.joblib`, `calibrator.joblib`, `background.npy`, `meta.json` — never `members/`).
- Never commit raw corpora, `.mbox` files, `.env` files, or personal-data-derived artifacts (`backend/models/`, `backend/data/raw/`, `backend/reports/` are gitignored).
- A model trained with personal mailbox data may enter `backend/release/model/` only after `python -m scripts.audit_model` reports 0 findings and the owner approves release.
- No emojis in code, comments, logs, UI, documentation, or commit messages.
- Backend tests: `cd backend; .\.venv\Scripts\python.exe -m pytest -q`
- Frontend checks: `cd frontend; npm test; npm run build`

## Review Focus

- `GET /api/model` must stay backward-compatible when serving an older artifact that lacks `candidates`, `ensemble`, `operating_points`, or `out_of_sample`.
- `Model.tsx` must render cleanly for synthetic demo artifacts (no `out_of_sample`, explicit synthetic warning) and real-corpus artifacts without hardcoding stale recall/FPR numbers in Limitations.
- Multi-candidate table must display the full metric set recorded in `meta.json` (`accuracy`, `precision`, `recall`, `f1_phish`, `f1_macro`, `fpr`, `roc_auc`, `pr_auc`, `brier`) without horizontal overflow breaking the layout.
- Evaluation on `backend/data/raw/mailbox-second/` must verify zero path overlap (`ham.status == "distinct"`) against the training mailbox.
- Activating a local model in `backend/models/active` must not alter `backend/release/model/` until audited and explicitly released.

---

### Task 1: Isolate second mailbox and train all five candidates on primary + public corpora

**Files:**
- Move: `backend/data/raw/mailbox/<second-mailbox>.mbox` -> `backend/data/raw/mailbox-second/<second-mailbox>.mbox`
- Output (gitignored): `backend/models/<tag>/`, `backend/models/active/`, `backend/reports/training_report.{json,md}`

- [x] **Step 1: Isolate the second mailbox**
  Move the second Gmail Takeout export to `backend/data/raw/mailbox-second/` so `backend/data/raw/mailbox/` contains only `All mail Including Spam and Trash.mbox`.

- [ ] **Step 2: Run multi-candidate corpus training**
  Run:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -u -m training.train --source corpus `
    --phish-dir ..\.tmp\nazario-train-pre2024 data\raw\kaggle\ceas08\phishing data\raw\kaggle\nigerian-fraud\phishing `
    --legit-dir data\raw\spamassassin\easy_ham data\raw\spamassassin\hard_ham data\raw\kaggle\ceas08\legitimate data\raw\kaggle\spamassassin-kaggle\legitimate `
    --legit-mailbox data/raw/mailbox --legit-until 2026-01-01 `
    --out models --reports reports --activate --allow-personal-data
  ```
  Expected: Trains `logistic_regression`, `random_forest`, `extra_trees`, `hist_gradient_boosting`, `xgboost` (plus `baseline_url_only_rf`), calibrates each on validation, prints per-candidate and ensemble test metrics, and writes `models/active/meta.json` + `reports/training_report.{json,md}`.

---

### Task 2: Evaluate on unseen second mailbox, primary 2026 holdout, and run privacy audit

**Files:**
- Output (gitignored): `backend/reports/modern-holdout-primary/`, `backend/reports/modern-holdout-second-mailbox/`

- [ ] **Step 1: Score active model and all 5 candidates on primary 2026 holdout + Nazario 2024-2025**
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -u -m training.evaluate_modern --model models/active `
    --mailbox data/raw/mailbox --mailbox-since 2026-01-01 `
    --phish-dir ..\.tmp\nazario-holdout-2024-2025 --phish-since 1970-01-01 --phish-until 2039-01-01 `
    --out reports/modern-holdout-primary
  ```

- [ ] **Step 2: Score active model and all 5 candidates on unseen second mailbox (`mailbox-second`)**
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -u -m training.evaluate_modern --model models/active `
    --mailbox data/raw/mailbox-second `
    --phish-dir ..\.tmp\nazario-holdout-2024-2025 --phish-since 1970-01-01 --phish-until 2039-01-01 `
    --out reports/modern-holdout-second-mailbox
  ```
  Expected: `leakage.ham.status == "distinct"` and `leakage.status == "clear"`, producing per-candidate and aggregate FPR/recall on mail never seen in training.

- [ ] **Step 3: Run the privacy audit**
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m scripts.audit_model --model models/active --mailbox data/raw/mailbox
  ```
  Expected: `0 findings` and `background_rows_personal == 0`.

---

### Task 3: Expose ensemble summary and operating points on `GET /api/model`

**Files:**
- Modify: `backend/app/schemas.py:64-81`
- Modify: `backend/app/api/analyses.py:159-166`
- Modify: `backend/tests/test_api.py:135-150`

- [ ] **Step 1: Add failing assertions in `backend/tests/test_api.py`**
  Assert `/api/model` returns `ensemble` (with `members`, `test`, `paired_vs_selected`) and `operating_points` when present in `meta.json`.
- [ ] **Step 2: Run pytest on `test_model_endpoint` to verify failure**
  Run: `cd backend; .\.venv\Scripts\python.exe -m pytest tests/test_api.py -k test_model -q`
- [ ] **Step 3: Add optional `ensemble` and `operating_points` fields to `ModelInfo` and `/api/model`**
- [ ] **Step 4: Re-run `pytest tests/test_api.py -q` and confirm pass**

---

### Task 4: Update Frontend Model Page (`Model.tsx`) with full multi-model metrics & ensemble details

**Files:**
- Modify: `frontend/src/types.ts:43-70`
- Modify: `frontend/src/pages/Model.tsx:108-295`
- Modify: `frontend/src/styles/report.css` (only if needed for wide candidate metric table scroll)
- Create: `frontend/src/pages/Model.test.tsx`

- [ ] **Step 1: Write Vitest tests in `frontend/src/pages/Model.test.tsx`**
  Cover:
  1. Rendering all 5 candidates with full metrics (`accuracy`, `precision`, `recall`, `f1_phish`, `f1_macro`, `fpr`, `roc_auc`, `pr_auc`, `brier`) and `(active)` marker.
  2. Rendering the evaluation-only ensemble summary (`mean` metrics + McNemar p-value) when `ensemble` is present.
  3. Rendering `out_of_sample` (including second-mailbox details when provided) without hardcoded stale numbers in Limitations.
  4. Handling synthetic models cleanly (showing synthetic warning, hiding `out_of_sample`).
- [ ] **Step 2: Run `cd frontend; npm test` to confirm new tests fail before implementation**
- [ ] **Step 3: Update `ModelInfo` in `frontend/src/types.ts` and update `frontend/src/pages/Model.tsx`**
- [ ] **Step 4: Run `cd frontend; npm test; npm run build` and confirm all pass**

---

### Task 5: Update documentation and (upon owner approval) promote audited release artifact

**Files:**
- Modify: `docs/18-open-manual-actions.md`, `docs/22-training-methodology-and-measurements.md`, `README.md`, `AGENTS.md`
- Release (only after audit clean + explicit owner approval): `backend/release/model/` via `python -m scripts.release_model`

- [ ] **Step 1: Record the new multi-candidate training metrics, aggregate numbers, and second-mailbox evaluation results in `docs/22-training-methodology-and-measurements.md`**
- [ ] **Step 2: Update `docs/18-open-manual-actions.md` once the second-mailbox evaluation is complete**
- [ ] **Step 3: Update `backend/release/model/` (with `--allow-personal-data` and `out_of_sample` annotation) if approved by the owner, then run full backend + frontend verification**
