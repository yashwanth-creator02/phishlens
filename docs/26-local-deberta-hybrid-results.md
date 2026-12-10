# 26 - Local DeBERTa-v3-small Hybrid Benchmark Results (`exp/deberta-hybrid`)

This document records the measured results of adding fine-tuned `microsoft/deberta-v3-small` (`141,896,450` parameters) as an opt-in 2-feature `"nlp"` group (`nlp_phish_prob`, `nlp_score_missing`) alongside PhishLens's 65 structural features on the isolated `exp/deberta-hybrid` branch.

> **Deployment boundary:** Peak RSS during local hybrid inference with `ExtraTrees` + `TreeSHAP` + `DebertaTextScorer` measured `1,309.9 MB` (`582.5–604 MB` for `deberta-v3-small` alone). This experiment stays strictly on `exp/deberta-hybrid` and must **never** be merged into `main` (Render 512 MB RAM ceiling).

---

## 1. Training & Zero-Leakage Protocol

- **Corpus (`20261209-s7` exact match):** `63,327` loaded -> `62,053` after excluding `1,274` `spamassassin.taint.org` rows (`47,333` fit / `5,092` validation / `9,628` test on `split_grouped`, `seed=7`, `sigmoid` calibration).
- **Transformer training (`Kaggle Tesla T4` GPU, zero personal data):**
  - Only the `37,985` non-empty **public-corpus `fit`-split** messages (`nazario-train-pre2024`, `ceas08`, `nigerian-fraud`, `spamassassin`, `spamassassin-kaggle`) were uploaded to a private Kaggle dataset (`mystcreator/phishlens-public-text-s7`).
  - Zero personal mailbox rows (`data/raw/mailbox`, `data/raw/legit-mailboxes`, `mailbox-second`) left the local machine.
  - 3-fold `GroupKFold` over sender domains produced leak-free `oof_public_fit.csv` (`37,985` rows), and one final `fit`-only `deberta-v3-small` checkpoint (`text_encoder/`) scored `public_eval_scores.csv` (`19,884` rows: public `val`/`test` + `nazario-holdout-2024-2025` + `phishing_pot-eval-2024-2025`).
- **Local tabular fusion (`backend/.venv-local`, `float32` CPU):**
  - `12,299` pre-2026 local mailbox emails were scored strictly locally with `DebertaTextScorer`, combined with `--nlp-cache`, and trained across all 5 tabular candidates in `training.train` (`13,954s`).
  - Selected winner on validation: **`extra_trees-corpus-20261210-s7`**.

---

## 2. Grouped Test Split Comparison (`n = 9,628`)

| Candidate (Sigmoid-Calibrated) | 65-Feature Baseline Macro F1 | 67-Feature Hybrid Macro F1 | Hybrid ROC-AUC | Hybrid FPR |
|---|---:|---:|---:|---:|
| `logistic_regression` | 0.911 | **0.977** | 0.990 | 0.025 |
| `random_forest` | 0.965 | **0.989** | 0.999 | 0.010 |
| `extra_trees` *(hybrid winner)* | 0.964 | **0.987** | 0.999 | 0.012 |
| `hist_gradient_boosting` *(65-feat release)* | 0.975 | **0.988** | 0.999 | 0.010 |
| `xgboost` | 0.972 | **0.990** | 0.999 | 0.009 |
| `aggregate_mean` *(eval only)* | 0.970 | **0.989** | 0.999 | 0.009 |

- **Ablation (XGBoost, drop one group on `9,628` test):** Dropping `nlp` lowers macro F1 from `0.990` to `0.972` (`ROC-AUC` `0.999` -> `0.995`), whereas dropping any other single group yields `0.984–0.991` — confirming `nlp_phish_prob` adds non-redundant signal.
- **Exact McNemar (`aggregate_mean` vs `extra_trees`):** `21` aggregate-only vs `10` single-model-only correct (`p = 0.0708`).

---

## 3. Locked Out-of-Sample Holdout Comparison

All evaluations ran with `evaluate_modern.py` (`leakage = clear`, thresholds `LOW <= 17`, `HIGH >= 76`).

### Holdout 1: `mailbox-second` (`3,240` unseen ham) + `Nazario 2024–2025` (`787–788` phish)

| Model | FPR@0.5 | FPR@band (17) | Macro FPR@band | Recall@0.5 | Recall@band (17) | Combined F1@band | ROC-AUC | PR-AUC | Recall@1% FPR | Recall@5% FPR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline `hist_gradient_boosting-20261209-s7` (65) | 0.005 | 0.010 | **0.049** | 0.606 | 0.732 | 0.825 | 0.973 | 0.916 | 0.727 | - |
| Hybrid `extra_trees-20261210-s7` (67, selected) | **0.003** | 0.018 | 0.070 | 0.574 | **0.788** | **0.847** | **0.979** | **0.934** | 0.683 | **0.888** |
| Hybrid `hist_gradient_boosting` (67) | **0.002** | **0.007** | - | **0.638** | 0.742 | - | - | - | - | - |
| Hybrid `random_forest` (67) | 0.004 | 0.012 | - | **0.656** | **0.793** | - | - | - | - | - |
| Hybrid `aggregate_mean` (67, eval only) | **0.002** | 0.011 | - | 0.623 | **0.793** | - | - | - | - | - |

- **Holdout 1 calibration (`extra_trees-20261210-s7`):** `LOW` (`n=3,349`, pred `0.009`, obs `0.050`), `MEDIUM` (`n=384`, pred `0.459`, obs `0.857`), `HIGH` (`n=295`, pred `0.929`, obs **`0.990`**).

### Holdout 2: `friend_002.mbox` (`2,342` 2026+ ham) + `phishing_pot 2024–2025` (`2,653` phish)

| Model | `friend_002` FPR@0.5 | `friend_002` FPR@band | `friend_002` Macro FPR | `phishing_pot` Recall@0.5 | `phishing_pot` Recall@band | Combined F1@band | ROC-AUC | PR-AUC | Recall@1% FPR |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline `hist_gradient_boosting-20261209-s7` (65) | 0.001 | 0.004 | **0.017** | 0.625 | - | - | - | - | - |
| Hybrid `extra_trees-20261210-s7` (67, selected) | **0.000** | **0.003** | 0.027 | **0.656** | **0.780** | **0.875** | **0.977** | **0.984** | **0.863** |
| Hybrid `hist_gradient_boosting` (67) | **0.000** | **0.000** | - | 0.608 | 0.702 | - | - | - | - |

- **Holdout 2 calibration (`extra_trees-20261210-s7`):** `HIGH` band (`n=1,549`) reached **`1.000`** observed phishing rate (`0` false positives in `HIGH` out of `2,342` unseen `friend_002` messages).

---

## 4. Latency, Memory, Sample Verdicts & Privacy Audit

- **Hardware:** `i7-12700H` CPU-only, `float32` inference (`torch.set_num_threads(4)`).
  - Note: Hugging Face's `microsoft/deberta-v3-small` defaults to `float16` in `config.json`; forcing `float32` on CPU cut DeBERTa forward latency ~23x (`870 ms/email` -> `38 ms/email`).
- **End-to-end local pipeline latency (`parse` + `65` features + `DeBERTa` + `ExtraTrees` + `TreeSHAP` + `reasons`):**
  - Median: **`385.2 ms/email`**, p95: **`657.0 ms/email`**, Peak RSS: **`1,309.9 MB`**.
- **Sample `.eml` verdicts (`extra_trees-corpus-20261210-s7`):**
  - `legit_bank_alert.eml`: `nlp_phish_prob = 0.9999` (text encoder alone misfires on public-only OTP wording), final hybrid score **`0` (`LOW`)** — structural/auth/negation features cleanly override the text-only false alarm.
  - `legit_newsletter.eml`: `nlp_phish_prob = 0.0002`, final hybrid score **`0` (`LOW`)**.
  - `phish_invoice_forwarded_inline.eml`: `nlp_phish_prob = 0.9998`, final hybrid score **`99` (`HIGH`)**, reasons `['nlp_semantic_risk', 'asks_payment']`.
  - `phish_paypal_direct.eml`: `nlp_phish_prob = 1.0000`, final hybrid score **`100` (`HIGH`)**, reasons `['nlp_semantic_risk', 'generic_greeting']`.
- **Privacy audit (`python -m scripts.audit_model`):**
  - Checked `background.npy`, `calibrator.joblib`, `meta.json`, `model.joblib` against `218` sender domains and `400` subject tokens -> **`CLEAN` (`0` findings, `0` personal rows in SHAP background)**.
