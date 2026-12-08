# Engine Improvements and Modern-Mail / Calibration Experiments

Date: 2026-12-08  
Branch: `feat/engine-modern-calibration` (isolated worktree `.worktrees/engine-modern-calibration`)

## 1. Context and Motivation

Previous evaluations on the unseen second Gmail mailbox (`backend/data/raw/mailbox-second/`, 3,240 legitimate messages) and `Nazario 2024-2025` (788 phishing messages) surfaced four concrete engine-level issues:

1. **False positives from plain-substring credential matching:** `credential_phrase_flag` and `requests_credentials` fired on legitimate bank security alerts containing warnings like *"Never share your OTP, CVV, or card number"* (`docs/21` section 14.4). Bank alert domains were heavily represented among top false positives on `mailbox-second`.
2. **Uncovered features in the reason engine:** Five of the eight features added during the 57-to-65 expansion (`has_port`, `percent_encoding_ratio`, `generic_greeting`, `subject_caps_ratio`, `subject_reply_without_history`) had no evidence-verified `Rule` in `backend/app/explain/templates.py`, forcing verdicts driven by them to fall back to `overall_pattern`. In addition, `archive_attachment` was listed on `risky_attachment` without a branch in `_attachment()`.
3. **Audit gate scanning evaluation-only `members/`:** `scripts/audit_model.py` walked all subdirectories including `members/` (evaluation-only candidate copies that `scripts/release_model.py` never copies into `release/model/`), causing a false-positive match on the English substring `"conditions"` inside `members/xgboost.joblib` while all four release artifacts passed cleanly.
4. **Cross-era training mix vs. calibration saturation:** Mixing 2003-2008 corpora (`SpamAssassin 2003`, `CEAS 2008`, `Nigerian 419`) with 2020-2025 Gmail mail produces a 0.981 corpus-source leak and inflates internal test metrics above 0.96, while isotonic calibration maps strong phishing to `1.0` (eliminating resolution in `HIGH` for SHAP deletion checks).

## 2. Changes Implemented and Why

### 2.1 Clause-local negation handling for credential phrases
- **Files:** `backend/app/features/common.py`, `backend/app/features/text_features.py`, `backend/app/features/action_features.py`, `backend/tests/test_features.py`
- **Design:** Added `count_non_negated_hits(text, phrases, window=80)` using word boundaries and clause splitting (`[.!?\n;]`). A phrase only counts if at least one occurrence has no negation cue (`never`, `do not`, `don't`, `will not`, `won't`, `cannot`, `can't`, `not`, `no one will`) inside the preceding 80-character clause window.
- **Why clause-bounded:** Prevents a negation in an earlier sentence (*"We never ask for your CVV."*) from suppressing a real credential request in the next sentence (*"Please verify your account and enter your password now."*).
- **Train/serve impact:** Keeps the exact 65-feature contract (`FEATURE_NAMES` unchanged), requiring retraining for train/serve alignment.

### 2.2 Evidence-verified rules for expansion features + archive attachments
- **Files:** `backend/app/features/url_features.py`, `backend/app/features/text_features.py`, `backend/app/explain/templates.py`, `backend/tests/test_reasons_and_bands.py`
- **Design:** Recorded `custom_ports` and `encoded_urls` (`>= 0.05` ratio) in `url` evidence, `generic_greetings` and `loud_subject` (`>= 4` letters and `>= 0.5` uppercase share) in `text` evidence, added the missing `archive` branch in `_attachment()`, and registered verified `Rule` entries: `custom_port`, `encoded_url`, `generic_greeting`, `loud_subject`, and `unverified_reply_subject`.
- **Why:** Preserves the strict invariant that no specific claim is shown unless verified against parsed email evidence, while reducing generic fallback reasons. Verified in smoke testing on `phish_paypal_direct.eml`, where `generic_greeting` surfaced cleanly as a verified reason.

### 2.3 Scoping `audit_model.py` to release artifacts by default
- **Files:** `backend/scripts/audit_model.py`, `backend/tests/test_audit_model.py`
- **Design:** `audit(..., include_members=False)` skips files under `members/` by default (recording `members_skipped: true`), with `--include-members` available for full inspection.
- **Why:** Matches `scripts/release_model.py`, which only copies `model.joblib`, `calibrator.joblib`, `background.npy`, and `meta.json`. Tested against `models-eval/corpus-sigmoid/hist_gradient_boosting-corpus-20261208-s7`, yielding `CLEAN` (0 findings, 0 personal rows in SHAP background).

### 2.4 Platt / Sigmoid calibration option in training
- **Files:** `backend/app/ml/registry.py`, `backend/training/train.py`, `backend/tests/test_training_ensemble.py`
- **Design:** Added `SigmoidCalibrator` in `app/ml/registry.py` (so `app/` can unpickle `calibrator.joblib` without depending on `training/`) fitting `LogisticRegression` on clipped log-odds of raw probabilities, wired via `fit_calibrator(..., method="isotonic"|"sigmoid")` and `--calibration` in `training/train.py`.
- **Why:** Tested whether smooth sigmoid calibration preserves `HIGH`-band resolution and improves ranking/calibration compared with piecewise-constant isotonic calibration.

## 3. Experiments and Measured Results

All out-of-sample evaluations used the exact same unseen holdout: `3,240` legitimate messages from `backend/data/raw/mailbox-second/` (`leakage: distinct`) paired with `788` phishing messages from `Nazario 2024-2025` (`4,028` total).

### Experiment A: Modern-only training (`modern-isotonic`)
- **Setup:** `Nazario 2015-2023` (2,117) + `phishing_pot` pre-2024 (1,778 kept after `2024-01-01` cutoff) = `3,895` phishing vs. `1,863` primary-mailbox ham pre-2026 (`5,758` total, `3,018` groups; split `4,238 / 534 / 986`).
- **Internal test split (`986` msgs):** URL-only RF baseline fell to `0.558` macro F1 (`0.840` FPR), proving the 2003/2008 era shortcut was removed. Selected model on the 534-message validation split was `logistic_regression` (macro F1 `0.921`, ROC-AUC `0.968`), while `hist_gradient_boosting` scored `0.939` macro F1.
- **Out-of-sample (`mailbox-second` + `Nazario 2024-2025`):**
  - `logistic_regression`: FPR@0.5 `0.051`, FPR@band `0.118`, domain-macro FPR `0.318`, recall@0.5 `0.537`, recall@band `0.744`, combined F1 `0.615`.
  - `hist_gradient_boosting`: FPR@0.5 `0.044`, FPR@band `0.045`, recall@0.5 `0.637`, recall@band `0.643`, combined F1 `0.702`.
- **Conclusion (Why it failed):** Dropping all 2003/2008 ham left only `1,863` legitimate messages from a single inbox. The classifier overfit that person's sender distribution, flagging unseen legitimate domains in `mailbox-second` (`nptel.iitm.ac.in` 131/134 = 97.8%, `credly.com` 24/25 = 96.0%, `bmsit.in` 12/12 = 100%). Until 2-3+ diverse modern inboxes exist in training, dropping historical ham diversity hurts real-world generalization.

### Experiment B: Full corpus + negation fix + sigmoid calibration (`corpus-sigmoid`)
- **Setup:** `Nazario pre-2024` + `CEAS 2008` + `Nigerian 419` + `SpamAssassin` + `Kaggle SpamAssassin` + `primary mailbox pre-2026` (`51,617` messages after removing `1,274` `taint` rows; split `38,837 / 4,400 / 8,380`).
- **Selected model:** `hist_gradient_boosting` (`hist_gradient_boosting-corpus-20261208-s7`), internal test macro F1 `0.972` (up from `0.969`), FPR `0.026` (down from `0.037`), Brier `0.023` (down from `0.024`).
- **Out-of-sample comparison against baseline (`corpus-isotonic`, `hist_gradient_boosting-corpus-20261207-s7`) on `mailbox-second` + `Nazario 2024-2025`:**

| Run / Model | FPR@0.5 | FPR@band (0.29) | Domain-macro FPR | Recall@0.5 | Recall@band | Combined F1@0.5 | ROC-AUC | PR-AUC | Recall@1% FPR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `corpus-isotonic` (`hist_gradient_boosting`) | 0.039 | **0.060** | **0.149** | **0.783** | 0.821 | **0.807** | 0.958 | 0.872 | 0.580 |
| `corpus-sigmoid` (`hist_gradient_boosting`) | **0.038** | 0.075 | 0.190 | 0.775 | **0.829** | 0.802 | **0.960** | **0.887** | **0.624** |
| `corpus-sigmoid` (`xgboost`) | **0.025** | **0.054** | - | 0.745 | 0.841 | 0.806 | - | - | - |
| `corpus-sigmoid` (`aggregate_mean`, eval only) | **0.020** | 0.063 | - | 0.758 | **0.862** | **0.823** | - | - | - |

- **Key takeaways:**
  1. **Ranking & fixed-budget triage improved with sigmoid:** `PR-AUC` rose from `0.872` to `0.887`, `ROC-AUC` from `0.958` to `0.960`, `Recall@1% FPR` jumped `+0.044` (`0.580 -> 0.624`), and the evaluation-only `aggregate_mean` reached `0.823` combined F1 (`0.020` FPR@0.5, `0.862` recall@band).
  2. **Threshold interaction (`BAND_LOW_MAX=29`):** Isotonic calibration held `FPR@band` tighter at `0.060` (`0.149` domain-macro) vs. sigmoid's `0.075` (`0.190` domain-macro) because sigmoid maps raw ~`0.33` probabilities right across `0.29` (validation recommended `LOW <= 33` for `<= 5%` FPR).
  3. **Why bank alerts still triggered FPs:** Even after fixing `"never share your OTP"` negation, `communications.sbi.co.in` was still flagged (`51/54`) due to high `financial_terms_ratio`, HTML structure, and zero prior history for that sender domain in the primary training mailbox.

## 4. Decision and Next Recommendations

- **Code changes kept on `feat/engine-modern-calibration`:** Negation-aware credential matching, five new evidence-verified reason rules + `archive` attachment rule, `audit_model.py` `members/` filtering, and `--calibration {isotonic,sigmoid}` training support.
- **Deployment recommendation:** Keep `isotonic` as the default when targeting the fixed `29/70` UI thresholds (`0.060` boundary FPR vs `0.075`), or pair `sigmoid` calibration with validation-derived band thresholds (`33/89`) for better ranking (`0.887` PR-AUC, `0.624` recall at 1% FPR). Do not deploy a modern-only model until 2-3+ diverse modern mailboxes (including non-Gmail providers) are available for training.
