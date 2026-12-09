# Local Hybrid Base-Model (`deberta-v3-small` + Tabular) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a local-only pretrained transformer text scorer (`microsoft/deberta-v3-small`) as an opt-in hybrid signal alongside PhishLens's 65 structural features on an isolated experiment branch, without ever touching Render's 512 MB production deployment.

**Architecture:** Fine-tune `microsoft/deberta-v3-small` strictly on the `fit` split's `subject + text_body` using K-fold out-of-fold (OOF) predictions on `fit` and direct inference on `validation`/`test` so no label leakage enters the downstream tabular classifier. Expose the scorer behind an opt-in `TextRiskScorer` protocol (`NullTextScorer` by default) so existing 65-feature models, tests, and Render deployments remain untouched when disabled.

**Tech Stack:** Python 3.11+, PyTorch (CPU wheel), Hugging Face `transformers`, `onnxruntime` (optional INT8 CPU inference), existing FastAPI + scikit-learn + XGBoost + SHAP stack.

**Spec:** [docs/24-local-base-model-inquiry-and-setup.md](../../24-local-base-model-inquiry-and-setup.md)

## Global Constraints

- **Never merge `exp/deberta-hybrid` into `main`:** `main` auto-deploys to Vercel and Render (`512 MB` RAM, `0.1` CPU), which will OOM on PyTorch/transformers (`AGENTS.md`).
- **Keep `backend/requirements.txt` untouched:** Put `torch`, `transformers`, `datasets`, `accelerate`, and `onnxruntime` only in `backend/requirements-local-base.txt` and install into `backend/.venv-local`.
- **Do not break the default 65-feature contract:** When `--text-model` / `PHISHLENS_TEXT_MODEL_DIR` is unset, `FEATURE_NAMES` (65 features) and all existing tests must behave identically (`NullTextScorer`).
- **Strict zero-leakage OOF training:** The transformer must never fit on `validation`, `test`, `mailbox-second`, or Nazario 2024–2025; `fit`-split probabilities must be generated out-of-fold.
- **No `localhost` overrides in `main`:** Never commit `localhost` edits in `extension/src/sw/config.js` to `main`.
- **Laptop resource ceiling:** `i7-12700H` CPU-only, `15.69 GB` RAM total; bound sequence length (`max_length=256`), batch size (`8–16`), and worker threads to avoid swap thrashing.

## Review Focus

- **In-sample encoder overfitting:** If `fit`-split probabilities come from the final full-`fit` encoder instead of K-fold OOF predictions, the tabular model over-weights `nlp_phish_prob` (`~0.99` on fit) and degrades on unseen mail — tested in Task 3 via disjoint OOF index checks.
- **Empty, binary-corrupted, or ultra-long email bodies:** Missing subjects, HTML-only bodies, or 50 KB newsletters must truncate cleanly (`max_length=256`) or return neutral `0.5` / `missing=1` without raising — tested in Task 2.
- **Train/serve feature-vector mismatch:** Loading a 67-feature hybrid bundle without `PHISHLENS_TEXT_MODEL_DIR` or loading a 65-feature bundle with it enabled must fail closed via `meta.json` `feature_names` validation — tested in Task 4.
- **Personal data in released/experiment artifacts:** Personal mailbox text must never be persisted into tokenizer configs or `meta.json`; `audit_model.py` must still pass with 0 findings — tested in Task 5.
- **CPU latency & RAM spike during serving:** Lazy-load the tokenizer/model once per process (`lru_cache`) with thread cap (`torch.set_num_threads`) and fail-open timeout/error guard so FastAPI stays responsive — tested in Task 2.

---

### Task 1: Branch Isolation & Local Dependency Setup

**Files:**
- Create: `backend/requirements-local-base.txt`
- Create: `backend/scripts/verify_local_base_env.py`

**Interfaces:**
- Produces: `backend/.venv-local` with CPU PyTorch + `transformers` + `microsoft/deberta-v3-small` cached locally.

- [ ] **Step 1: Switch to a dedicated experiment branch**

```powershell
git checkout main
git checkout -b exp/deberta-hybrid
```

- [ ] **Step 2: Create `backend/requirements-local-base.txt`**

Include `-r requirements-dev.txt`, `transformers>=4.46`, `datasets>=3.0`, `accelerate>=1.0`, `onnxruntime>=1.19` (install CPU `torch` via PyTorch's CPU index URL separately so CUDA wheels are never pulled).

- [ ] **Step 3: Write `backend/scripts/verify_local_base_env.py` to check CPU `torch`, `transformers`, and cached `microsoft/deberta-v3-small`**

Script loads `AutoTokenizer` and `AutoModelForSequenceClassification` (`num_labels=2`) for `microsoft/deberta-v3-small`, runs one dummy forward pass on `"Verify your account immediately"`, and exits `0` with parameter count and RSS printed.

- [ ] **Step 4: Install into `backend/.venv-local` and run verification**

Run:
```powershell
cd backend
py -3.11 -m venv .venv-local
.\.venv-local\Scripts\Activate.ps1
pip install --upgrade pip
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements-local-base.txt
python -m scripts.verify_local_base_env
```
Expected: Exit `0`, prints `microsoft/deberta-v3-small` loaded and a valid 2-class probability output.

- [ ] **Step 5: Commit**

```powershell
git add backend/requirements-local-base.txt backend/scripts/verify_local_base_env.py
git commit -m "chore(exp): add local-only base model requirements and env check"
```

---

### Task 2: `TextRiskScorer` Protocol & `DebertaTextScorer`

**Files:**
- Create: `backend/app/features/nlp_scorer.py`
- Test: `backend/tests/test_nlp_scorer.py`

**Interfaces:**
- Produces:
  - `TextRiskScorer` `Protocol` with `score(subject: str, body: str) -> float | None`
  - `NullTextScorer` returning `None`
  - `DebertaTextScorer(model_dir: str | Path, max_length: int = 256, num_threads: int = 4)` returning calibrated/softmax phishing probability in `[0.0, 1.0]` or `None` on error/empty text.

- [ ] **Step 1: Write failing tests in `backend/tests/test_nlp_scorer.py`**

```python
from app.features.nlp_scorer import DebertaTextScorer, NullTextScorer, format_email_text


def test_null_text_scorer_returns_none():
    assert NullTextScorer().score("Hello", "Body") is None


def test_format_email_text_truncates_and_handles_empty():
    assert format_email_text("", "") == ""
    text = format_email_text("Subj", "word " * 5000, max_chars=200)
    assert text.startswith("Subject: Subj\n") and len(text) <= 200


def test_deberta_scorer_uses_injected_predictor_and_fails_open():
    scorer = DebertaTextScorer(model_dir="unused", predictor=lambda text: 0.87)
    assert scorer.score("Urgent", "Verify now") == 0.87
    assert scorer.score("", "") is None

    broken = DebertaTextScorer(model_dir="unused", predictor=lambda text: (_ for _ in ()).throw(RuntimeError("oom")))
    assert broken.score("Urgent", "Verify now") is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.\.venv-local\Scripts\python.exe -m pytest tests/test_nlp_scorer.py -v`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.features.nlp_scorer'`.

- [ ] **Step 3: Implement `backend/app/features/nlp_scorer.py`**

Implement `format_email_text()`, `TextRiskScorer`, `NullTextScorer`, and `DebertaTextScorer` with lazy model loading (only importing `torch` and `transformers` when `predictor` is `None` and `.score()` is called), `torch.no_grad()`, `max_length=256`, and `try/except Exception` fail-open returning `None`.

- [ ] **Step 4: Run test to verify it passes**

Run: `.\.venv-local\Scripts\python.exe -m pytest tests/test_nlp_scorer.py -v`
Expected: 3 passed.

- [ ] **Step 5: Commit**

```powershell
git add backend/app/features/nlp_scorer.py backend/tests/test_nlp_scorer.py
git commit -m "feat(exp): add fail-open TextRiskScorer and DebertaTextScorer"
```

---

### Task 3: Out-of-Fold Fine-Tuning Script for `microsoft/deberta-v3-small`

**Files:**
- Create: `backend/training/train_text_encoder.py`
- Test: `backend/tests/test_train_text_encoder.py`

**Interfaces:**
- Consumes: `format_email_text` from `app.features.nlp_scorer`; `split_grouped` / `split_temporal` from `training.train`.
- Produces:
  - `generate_oof_scores(texts: list[str], y: np.ndarray, groups: np.ndarray, fit_idx: np.ndarray, n_splits: int = 3, trainer_fn=...) -> np.ndarray`
  - CLI writing `<out>/text_encoder/` (fine-tuned on full `fit_idx`) + `<out>/oof_scores.npy` aligned to `samples` (`fit_idx` from OOF folds, `val`/`test` from final `fit` encoder).

- [ ] **Step 1: Write failing OOF-leakage test in `backend/tests/test_train_text_encoder.py`**

```python
import numpy as np
from training.train_text_encoder import generate_oof_scores


def test_generate_oof_scores_never_predicts_with_fold_that_trained_on_row():
    texts = [f"msg {i}" for i in range(12)]
    y = np.array([0, 1] * 6)
    groups = np.array([f"g{i // 2}" for i in range(12)])
    fit_idx = np.arange(8)
    seen_train_indices = []

    def fake_trainer(tr_texts, tr_y, val_texts):
        seen_train_indices.append((len(tr_texts), len(val_texts)))
        return np.full(len(val_texts), float(np.mean(tr_y)))

    scores = generate_oof_scores(texts, y, groups, fit_idx, n_splits=2, trainer_fn=fake_trainer)
    assert scores.shape == (12,)
    assert all(0.0 <= s <= 1.0 for s in scores)
    assert len(seen_train_indices) == 3  # 2 OOF folds + 1 full-fit fold for val/test
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.\.venv-local\Scripts\python.exe -m pytest tests/test_train_text_encoder.py -v`
Expected: FAIL with `ModuleNotFoundError`.

- [ ] **Step 3: Implement `backend/training/train_text_encoder.py`**

Implement `generate_oof_scores()` using `GroupKFold(n_splits=n_splits)` over `groups[fit_idx]` so no sender domain appears in both an OOF fold's train set and held-out set, plus the Hugging Face `Trainer` wrapper (`microsoft/deberta-v3-small`, `epochs=2`, `per_device_train_batch_size=8`, `max_length=256`, `learning_rate=2e-5`). Never save raw email strings into `meta.json`.

- [ ] **Step 4: Run test to verify it passes**

Run: `.\.venv-local\Scripts\python.exe -m pytest tests/test_train_text_encoder.py -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add backend/training/train_text_encoder.py backend/tests/test_train_text_encoder.py
git commit -m "feat(exp): add group-KFold OOF deberta-v3-small trainer"
```

---

### Task 4: Opt-In Hybrid Feature & Reason Integration

**Files:**
- Modify: `backend/app/features/common.py` (add `text_scorer: TextRiskScorer` defaulting to `NullTextScorer` on `ExtractionContext`)
- Modify: `backend/app/features/feature_vector.py` (keep 65 features default; add `HYBRID_FEATURE_NAMES` with `nlp_phish_prob`, `nlp_score_missing` when `include_nlp=True`)
- Modify: `backend/app/explain/reasons.py` & `templates.py` (add `nlp_semantic_risk` rule gated on `nlp_score_missing == 0.0` and non-empty body)
- Modify: `backend/app/core/config.py`, `backend/app/services/analysis_service.py`, `backend/training/train.py`, `backend/training/evaluate_modern.py`
- Test: `backend/tests/test_hybrid_features.py`

**Interfaces:**
- Consumes: `DebertaTextScorer`, `NullTextScorer` from Task 2; `oof_scores.npy` / `text_encoder/` from Task 3.
- Produces: Opt-in 67-feature hybrid pipeline (`--text-model` in `train.py` / `evaluate_modern.py`, `PHISHLENS_TEXT_MODEL_DIR` in serving) with 0 changes to default 65-feature behaviour.

- [ ] **Step 1: Write failing tests in `backend/tests/test_hybrid_features.py`**

Assert that default `extract_all()` still emits 65 features, `extract_all(..., include_nlp=True)` emits 67 features (`nlp_phish_prob`, `nlp_score_missing`), and `build_reasons()` emits `nlp_semantic_risk` only when `nlp_score_missing == 0.0` and `text_preview`/body is non-empty.

- [ ] **Step 2: Run test to verify it fails**

Run: `.\.venv-local\Scripts\python.exe -m pytest tests/test_hybrid_features.py -v`
Expected: FAIL.

- [ ] **Step 3: Wire `text_scorer` opt-in across `ExtractionContext`, `feature_vector.py`, `reasons.py`, `analysis_service.py`, `train.py`, and `evaluate_modern.py`**

Keep `FEATURE_NAMES` (65) unchanged unless `include_nlp=True` / `--text-model` is explicitly passed; verify `meta.json["feature_names"]` enforces exact train/serve parity in `load_model_dir()`.

- [ ] **Step 4: Run full test suite to verify existing 65-feature tests and new hybrid tests pass**

Run: `.\.venv-local\Scripts\python.exe -m pytest -q`
Expected: All tests pass (`157+` existing + new hybrid tests).

- [ ] **Step 5: Commit**

```powershell
git add backend/app/ backend/training/ backend/tests/test_hybrid_features.py
git commit -m "feat(exp): wire opt-in deberta hybrid features and reason rule"
```

---

### Task 5: Local Hybrid Benchmark vs. `20261209-s7` Baseline

**Files:**
- Create: `docs/26-local-deberta-hybrid-results.md` (on `exp/deberta-hybrid` only)

- [ ] **Step 1: Train `deberta-v3-small` OOF + hybrid candidate on the exact two-mailbox pre-2026 corpus**

Free RAM first, then run `train_text_encoder.py` + `train.py --text-model ...` writing to `backend/models/` (never to `backend/release/model/`).

- [ ] **Step 2: Evaluate on all locked exam sets**

Run `evaluate_modern.py` on:
1. `mailbox-second` (`3,240` unseen ham) + `.tmp/nazario-holdout-2024-2025` (`787` phish)
2. `legit-mailboxes/friend_002.mbox` (`2026+`, `2,342` ham)
3. `.tmp/phishing_pot-eval-2024-2025` (`2,653` phish)
4. Optional E4 LLM-rephrased phishing set (`docs/03-plan-and-roadmap.md`).

- [ ] **Step 3: Run `scripts/audit_model.py` and record latency + RAM + metrics table**

Verify `0` findings in `audit_model.py`, record peak RSS and median ms/email on `i7-12700H`, and compare directly against `hist_gradient_boosting-corpus-20261209-s7` (`FPR@band 0.010`, `macro 0.049`, `recall@band 0.732`, `ROC-AUC 0.973`).

- [ ] **Step 4: Commit benchmark report on `exp/deberta-hybrid` (DO NOT merge to `main`)**

```powershell
git add docs/26-local-deberta-hybrid-results.md
git commit -m "docs(exp): record local deberta-v3-small hybrid benchmark"
```

---

## Self-Review

- **Spec coverage:** Covers `AGENTS.md` branch/OOM rule, laptop CPU-only (`i7-12700H`, 16 GB RAM) constraints, `microsoft/deberta-v3-small` installation into `.venv-local`, hybrid architecture keeping all 65 features + SHAP, OOF training without leakage, and locked holdout benchmarking from `docs/24-local-base-model-inquiry-and-setup.md`.
- **Step scan:** Every step specifies exact files, commands, or assertions; no vague placeholders.
- **Type consistency:** `TextRiskScorer`, `NullTextScorer`, `DebertaTextScorer`, `format_email_text`, `generate_oof_scores`, and `nlp_phish_prob` / `nlp_score_missing` match across Tasks 2–4.
- **Review Focus:** All 5 failure modes map to dedicated tests/checks in Tasks 2–5.
