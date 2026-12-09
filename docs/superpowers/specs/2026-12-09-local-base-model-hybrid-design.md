# Local Hybrid Base Model (`deberta-v3-small` + Tabular) Design

Date: 2026-12-09
Status: approved for implementation on `exp/deberta-hybrid` (never merge to `main`)
Implementation plan: [2026-12-09-local-base-model-hybrid.md](../plans/2026-12-09-local-base-model-hybrid.md)
Hardware & inquiry background: [24-local-base-model-inquiry-and-setup.md](../../24-local-base-model-inquiry-and-setup.md)

## Intent

PhishLens currently classifies emails using a calibrated tabular classifier over 65 structural features across six groups (`header`, `url`, `text`, `action`, `attachment`, `behaviour`). The `text` group relies on surface cues (`urgency_score`, `threat_score`, `exclaim_count`, `caps_ratio`, `generic_greeting`, `subject_caps_ratio`), which miss calm, well-written social-engineering or LLM-rephrased phishing emails that carry clean headers and few lexical triggers.

At the same time, a text-only transformer cannot inspect `SPF/DKIM/DMARC` authentication results, `Return-Path` mismatches, URL punycode/IP structure, attachment extensions, or per-sender behavioral baselines. Moreover, Render's production tier (`512 MB` RAM, `0.1` CPU) already peaks around `~257 MB` RSS with the tabular stack alone and will OOM if PyTorch and `transformers` are added to `main`.

This design adds `microsoft/deberta-v3-small` as a **local-only, opt-in semantic signal** alongside the existing 65 structural features on an isolated experiment branch (`exp/deberta-hybrid`), preserving exact train/serve parity, zero-leakage out-of-fold (OOF) training, and full backward compatibility with the default 65-feature pipeline.

## Goals

- Keep `main`, `backend/requirements.txt`, `backend/release/model/`, and all default 65-feature behaviour untouched (`NullTextScorer` by default).
- Isolate PyTorch and Hugging Face dependencies into `backend/requirements-local-base.txt` and `backend/.venv-local` on CPU-only laptop hardware (`i7-12700H`, `15.69 GB` RAM).
- Fine-tune `microsoft/deberta-v3-small` strictly on the `fit` split's `subject + text_body` via grouped K-fold out-of-fold (OOF) predictions inside `training/train.py --train-text-encoder`, preventing label leakage into the downstream tabular candidates and calibrators.
- Expose an opt-in 67-feature contract (`HYBRID_FEATURE_NAMES`: 65 structural features + `nlp_phish_prob` and `nlp_score_missing` in a new 7th group `"nlp"`) enforced end to end across training, evaluation, model loading, SHAP explanations, faithfulness checks, and persistence.
- Gate an evidence-verified `nlp_semantic_risk` reason rule on `nlp_score_missing == 0.0`, non-empty text, and `nlp_phish_prob >= 0.5`.
- Benchmark the hybrid pipeline locally against the `hist_gradient_boosting-corpus-20261209-s7` baseline on all locked holdout sets and confirm `audit_model.py` reports 0 findings.

## Non-Goals

- **No deployment to Render or merge to `main`.** Heavy transformer weights and PyTorch wheels stay strictly on `exp/deberta-hybrid`.
- **No ONNX INT8 export in the first pass.** `DebertaTextScorer` runs PyTorch FP32 on CPU first so accuracy and calibration can be measured cleanly against the trainer without quantization drift; ONNX INT8 export via `onnxruntime` is deferred to a follow-up if CPU inference latency needs optimization.
- **No replacement of the 65 structural features or ensemble serving.** One tabular winner + one calibrator + one SHAP path remain the served model, now with 67 features when hybrid mode is enabled.
- **No `localhost` overrides committed to `main`** in `extension/src/sw/config.js`.

## Design Decisions

| Topic | Decision | Rationale |
|---|---|---|
| OOF alignment with `train.py` | Integrated via `train.py --train-text-encoder` (while keeping `train_text_encoder.py` importable/runnable standalone) | `train.py` applies `--phish-until`, `--legit-until`, `--limit`, `spamassassin.taint.org` filtering, and `split_grouped` / `split_temporal`. Running OOF inside `train.py` after those filters guarantees row indices and domain groups match identically. |
| Feature group & reason gating | New 7th group `"nlp"` + require `nlp_phish_prob >= 0.5` in `nlp_semantic_risk` check | Keeps `nlp_semantic_risk` from competing with `"text"` rules (`urgency`, `generic_greeting`, `loud_subject`) for the 1-per-group slot in `build_reasons()`, and prevents low-risk probabilities from surfacing a false warning. |
| Inference runtime | PyTorch FP32 CPU (`AutoModelForSequenceClassification`) first | Eliminates quantization mismatch during initial benchmarking; ONNX INT8 remains an optional later optimization. |
| Missing/failed NLP score fallback | `nlp_phish_prob = 0.5` when `nlp_score_missing = 1.0` | `train.py` fits `LogisticRegression`, `RandomForest`, and `ExtraTrees` without an imputer; `NaN` would fail those candidates, while `0.5` is neutral and paired explicitly with the missingness indicator. |

## Architecture

### 1. Environment & Branch Isolation

- All code and experiments live on branch `exp/deberta-hybrid`.
- `backend/requirements-local-base.txt` extends `-r requirements-dev.txt` with `transformers>=4.46`, `datasets>=3.0`, `accelerate>=1.0`, and `onnxruntime>=1.19` (reserved for optional follow-up). CPU-only `torch` is installed from `https://download.pytorch.org/whl/cpu` into `backend/.venv-local`.
- `backend/requirements.txt` and `backend/Dockerfile` remain unchanged so production builds never pull PyTorch or `transformers`.
- `backend/scripts/verify_local_base_env.py` validates CPU `torch`, `transformers`, and local loading/forward pass of `microsoft/deberta-v3-small`.

### 2. Text Formatting & `TextRiskScorer` (`app/features/nlp_scorer.py`)

`format_email_text(subject: str, body: str, max_chars: int = 4000) -> str`:
- Normalizes `subject` and `body` whitespace; if both are empty after stripping, returns `""`.
- Formats as `Subject: <subject>\n\n<body>` (or just `<body>` if subject is empty, `Subject: <subject>` if body is empty) and truncates deterministically to `max_chars` before tokenization so multi-megabyte newsletters never stall CPU tokenization.

`TextRiskScorer` (`Protocol`):
- Method: `score(subject: str, body: str) -> float | None`.

Implementations:
1. `NullTextScorer`: always returns `None`. Default on `ExtractionContext`.
2. `DebertaTextScorer(model_dir: str | Path, max_length: int = 256, num_threads: int = 4, predictor: Callable[[str], float] | None = None)`:
   - Lazy-loads `AutoTokenizer` and `AutoModelForSequenceClassification` from `model_dir` only on the first `.score()` call when `predictor` is `None` (no module-level `torch`/`transformers` imports, so default 65-feature tests and Render never pay import cost).
   - Uses a process-wide `@lru_cache` loader keyed by resolved `model_dir` and configures `torch.set_num_threads(num_threads)` + `eval()` + `torch.no_grad()`.
   - Wraps tokenization and inference in `try/except Exception` (fail-open): returns `None` on empty formatted text or runtime error rather than failing the analysis request.
   - Supports an injected `predictor` callable for deterministic unit tests without model weights.

### 3. Hybrid Feature Vector Contract (`app/features/common.py`, `app/features/feature_vector.py`)

- `ExtractionContext` gains `text_scorer: TextRiskScorer = field(default_factory=NullTextScorer)`.
- `FEATURE_NAMES` (65 features) and `GROUPS` (6 groups) remain unchanged by default.
- New hybrid constants:
  - `NLP_FEATURE_NAMES = ["nlp_phish_prob", "nlp_score_missing"]`
  - `HYBRID_FEATURE_NAMES = FEATURE_NAMES + NLP_FEATURE_NAMES` (67 features)
  - `HYBRID_FEATURE_GROUP = {**FEATURE_GROUP, "nlp_phish_prob": "nlp", "nlp_score_missing": "nlp"}`
  - `HYBRID_GROUPS = [*GROUPS, "nlp"]`
- `extract_all(p: ParsedEmail, ctx: ExtractionContext, include_nlp: bool = False) -> FeatureResult`:
  - Always extracts the 65 structural features in the exact existing order.
  - When `include_nlp=False` (default): returns the 65-element `vector` and `evidence` unchanged.
  - When `include_nlp=True`: calls `ctx.text_scorer.score(p.subject, p.text_body)`.
    - If `prob is not None`: sets `nlp_phish_prob = clip(float(prob), 0.0, 1.0)` and `nlp_score_missing = 0.0`.
    - If `prob is None`: sets `nlp_phish_prob = 0.5` and `nlp_score_missing = 1.0`.
  - Records `evidence["nlp"] = {"score": values["nlp_phish_prob"] if not values["nlp_score_missing"] else None, "missing": bool(values["nlp_score_missing"]), "has_text": bool(format_email_text(p.subject, p.text_body))}` and appends `[values["nlp_phish_prob"], values["nlp_score_missing"]]` to `vector`.

### 4. Zero-Leakage Out-of-Fold Training (`training/train_text_encoder.py` & `training/train.py`)

`generate_oof_scores(texts, y, groups, fit_idx, n_splits=3, trainer_fn=...) -> np.ndarray`:
- Runs `GroupKFold(n_splits=n_splits)` strictly over `fit_idx` grouped by `groups[fit_idx]` (sender domain), ensuring no sender domain appears in both an OOF fold's training set and its held-out prediction fold.
- Writes each fold's OOF phishing probability into `scores[val_fold_idx]`.
- Fits one final `microsoft/deberta-v3-small` model on all of `fit_idx` and predicts probabilities for all non-`fit` rows (`val` and `test` indices).
- Training hyperparameters bounded for 16 GB CPU laptop: `epochs=2`, `per_device_train_batch_size=8`, `max_length=256`, `learning_rate=2e-5`, `weight_decay=0.01`, `dataloader_num_workers=0`, `fp16=False`.

Integration in `training/train.py`:
- New CLI flags:
  - `--train-text-encoder`: fits `deberta-v3-small` OOF on the selected split (using the first seed's `fit_idx` after corpus cutoffs and `taint` filtering) and saves the final full-`fit` encoder to `<out>/<tag>/text_encoder/`.
  - `--text-model <dir>`: uses an existing fine-tuned `DebertaTextScorer` directory without re-fitting (useful for evaluation or pre-trained encoder reuse; refuses to run if `--train-text-encoder` is also set).
- When either flag is active:
  - `X` is built as the 65-feature matrix first; after `taint` filtering and `fit/val/test` index assignment, the two `"nlp"` columns (`nlp_phish_prob`, `nlp_score_missing`) are appended to form the 67-feature `X_hybrid`.
  - Note on seed sweeps (`--seeds`): if `--seeds` lists multiple seeds alongside `--train-text-encoder`, each seed must either run its own OOF fit over that seed's `fit_idx` or restrict `--train-text-encoder` to single-seed runs so no `val`/`test` label from seed `k` leaks from seed `0`'s encoder. Design rule: `--train-text-encoder` requires a single seed (fail fast if `len(seeds) > 1`), preventing accidental cross-seed leakage while keeping training runtime bounded on CPU.
  - `meta.json` records `"feature_names": HYBRID_FEATURE_NAMES`, `"feature_group_map": HYBRID_FEATURE_GROUP` (or `"nlp_enabled": True`), and `"text_encoder": {"base_model": "microsoft/deberta-v3-small", "max_length": 256, "oof_splits": 3}` — never raw email text, subjects, or local paths.
  - `ablation` and `url_idx` use `HYBRID_FEATURE_NAMES`, `HYBRID_FEATURE_GROUP`, and `HYBRID_GROUPS` when hybrid mode is active.

### 5. Serving, Model Registry & Explainability Parity

- `Settings` (`app/core/config.py`): adds `text_model_dir: Path | None = None` (`PHISHLENS_TEXT_MODEL_DIR`).
- `ModelBundle` (`app/ml/registry.py`):
  - Exposes `feature_names: list[str]` (read from `meta["feature_names"]`) and `is_hybrid` (`len(self.feature_names) == len(HYBRID_FEATURE_NAMES)`).
  - `load_model_dir(d, expected_feature_names=None)`: accepts either `FEATURE_NAMES` (65) or `HYBRID_FEATURE_NAMES` (67), rejecting any other list as train/serve skew.
  - `load_active(model_dir, text_model_dir=None)` / `active_model` dependency: fails closed (`ModelNotAvailable`) if the loaded bundle has 67 `HYBRID_FEATURE_NAMES` while `PHISHLENS_TEXT_MODEL_DIR` is unset/missing, OR if `PHISHLENS_TEXT_MODEL_DIR` is set while the loaded bundle expects 65 `FEATURE_NAMES`.
- `app/explain/shap_engine.py` & `app/explain/faithfulness.py`:
  - Read feature names from `bundle.feature_names` instead of hardcoding `FEATURE_NAMES`, so SHAP explanations, LinearExplainer background fallbacks, and deletion faithfulness tests work identically on both 65- and 67-feature bundles.
- `app/services/analysis_service.py`:
  - Instantiates `DebertaTextScorer(settings.text_model_dir)` when `bundle.is_hybrid` (else `NullTextScorer()`), passes `include_nlp=bundle.is_hybrid` to `extract_all()`, and maps persisted `FeatureValue` rows using `bundle.feature_names` and `HYBRID_FEATURE_GROUP`.
- `app/explain/templates.py`:
  - Adds rule:
    - `key`: `"nlp_semantic_risk"`
    - `group`: `"nlp"`
    - `features`: `("nlp_phish_prob",)`
    - `template`: `"The message wording and context closely match phishing patterns identified by the text model."`
    - `check(v, ev)`: passes only when `v.get("nlp_score_missing", 1.0) == 0.0`, `v.get("nlp_phish_prob", 0.0) >= 0.5`, and `ev.get("nlp", {}).get("has_text")`.
- `frontend/src/components/ReasonCard.tsx`:
  - Optionally add `nlp: "Text model"` to `GROUP_LABEL` (existing fallback already renders `"nlp"` safely if untouched).

### 6. Modern Holdout Evaluation & Privacy Audit (`training/evaluate_modern.py`, `scripts/audit_model.py`)

- `evaluate_modern.py`: adds `--text-model <dir>` (or auto-resolves `<model_dir>/text_encoder` when `bundle.is_hybrid` and `--text-model` is omitted), extracts `HYBRID_FEATURE_NAMES` when `bundle.is_hybrid`, and fails closed if a hybrid model is evaluated without a text encoder.
- `scripts/audit_model.py`:
  - Skip `text_encoder/` alongside `members/` only when explicitly excluded or verify `text_encoder/` separately; default behavior should still prevent personal mailbox text or local paths from leaking into `meta.json` or tabular artifacts (`model.joblib`, `calibrator.joblib`, `background.npy`). Because `release_model.py` copies only `ARTIFACTS` (`model.joblib`, `calibrator.joblib`, `background.npy`, `meta.json`), `text_encoder/` is never part of a release directory.
  - Note in `audit_model.py`: SentencePiece/HF tokenizer vocabularies inside `text_encoder/` naturally contain thousands of 6+ character English subwords that overlap with `mailbox_subject_tokens()`; therefore, `audit_model.py` should skip `text_encoder` binary/vocab files unless `--include-text-encoder` is passed, while always auditing `meta.json`, `model.joblib`, `calibrator.joblib`, `background.npy`, and `text_encoder/config.json` for sender domains, email addresses, and personal paths.

## Data Flow

```text
Training (`exp/deberta-hybrid`):
  corpora + mailbox -> date cutoffs + taint filter -> split (70% fit / 10% val / 20% test)
      |
      +--> 65 structural features (X_struct)
      |
      +--> GroupKFold OOF on fit (deberta-v3-small) -> fit NLP probs (no leakage)
      |    Full fit encoder -> text_encoder/ -> val & test NLP probs
      |
      +--> concat -> X_hybrid (67 features) -> 5 tabular candidates + calibrators + SHAP background

Serving (local opt-in via PHISHLENS_TEXT_MODEL_DIR):
  raw .eml -> parse -> 65 structural features + DebertaTextScorer(subject, body)
           -> 67-feature vector -> ModelBundle -> calibrated score + SHAP + verified reasons
```

## Verification & Success Criteria

1. **Default 65-feature safety:** With `PHISHLENS_TEXT_MODEL_DIR` unset, all existing `157+` backend tests pass unchanged and `FEATURE_NAMES` stays length 65.
2. **Unit & contract tests:**
   - `test_nlp_scorer.py`: `NullTextScorer`, truncation/empty text handling, fail-open on runtime exceptions.
   - `test_train_text_encoder.py`: `generate_oof_scores()` guarantees disjoint domain folds on `fit` and exact fold counts (`n_splits + 1`).
   - `test_hybrid_features.py`: 65 vs 67 vector parity, `nlp_semantic_risk` gating (`nlp_score_missing == 0.0`, `nlp_phish_prob >= 0.5`, non-empty text), `load_model_dir` train/serve mismatch rejection, SHAP + faithfulness compatibility on 67 features.
3. **Locked benchmark comparison (`docs/26-local-deberta-hybrid-results.md` on `exp/deberta-hybrid`):**
   - Compare hybrid vs `hist_gradient_boosting-corpus-20261209-s7` (`FPR@band 0.010`, `macro 0.049`, `recall@band 0.732`, `ROC-AUC 0.973`) across `mailbox-second`, `friend_002.mbox`, Nazario 2024–2025, `phishing_pot` 2024–2025, and optional E4 LLM-rephrased phishing.
   - Record CPU latency (median ms/email), peak RSS, and `audit_model.py` 0-finding output.
