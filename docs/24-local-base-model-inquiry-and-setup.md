# 24 - Local Base Model Inquiry, Hardware Fit & Setup Guide

This document captures the technical evaluation, hardware findings, deployment boundaries, and step-by-step installation guide from the *Project Base Model Inquiry* discussion (`5d544987-51eb-4915-b89c-dc591f7a849c`), combined with the `2026-12-09` two-mailbox release baseline.

---

## 1. Does PhishLens Use a Base Model Today?

**No.** Production PhishLens (`hist_gradient_boosting-corpus-20261209-s7` in `backend/release/model/`) is a **classical tabular machine learning pipeline** trained from scratch on **65 structured features** across six groups (`header`, `url`, `text`, `action`, `attachment`, `behaviour`).

- The training suite (`backend/training/train.py`) fits five classical algorithms (`logistic_regression`, `random_forest`, `extra_trees`, `hist_gradient_boosting`, `xgboost`), calibrates each on validation (`sigmoid` for the current release), compares them, and exports one winning classifier plus SHAP explanations verified against email evidence.
- Classical tabular models do **not** require an external pretrained base model. A pretrained transformer base model is only needed when learning semantic representations directly from raw text.

---

## 2. Why Not Deploy a Base Model to Render?

From [AGENTS.md](../../AGENTS.md):

- Pushing to `main` auto-deploys the frontend to **Vercel** and the backend to **Render's free Docker web service (`512 MB RAM`, `0.1 CPU`)**.
- A single demo analysis with the lightweight classical model already peaks around **~257 MB RSS**.
- Adding PyTorch + Hugging Face `transformers` + even a small transformer checkpoint exceeds `512 MB` RAM and will **OOM (Out Of Memory)** on Render.
- **Rule:** All heavy base-model / transformer experiments **must stay on a separate local-only branch** (e.g., `exp/deberta-hybrid`) and **must never be merged into `main`**.

---

## 3. Measured Laptop Hardware & Model Selection

Hardware measured on the development laptop:

| Component | Specification |
|---|---|
| CPU | 12th Gen Intel Core i7-12700H (`14` cores, `20` logical processors, `2.30 GHz`) |
| RAM | `15.69 GB` total (`~2.77 GB` free with heavy background apps open; close browsers/apps to free `6–10 GB` before training) |
| GPU | Intel Iris Xe Graphics (integrated only; **no discrete NVIDIA/CUDA GPU**, `nvidia-smi` absent) |
| Disk (`C:`) | `134.67 GB` free |
| Python | `3.11.9` (64-bit) |

### Recommended Open-Source Base Models (CPU-Only, 16 GB RAM)

| Model | Size / Params | Role | Why Pick / Avoid |
|---|---|---|---|
| **`microsoft/deberta-v3-small`** *(Primary recommendation)* | ~141M params (~550 MB FP32, ~150 MB ONNX INT8) | Fine-tuned text encoder for `subject + body` | Best accuracy-to-parameter ratio for subtle social engineering and calm, AI-written phishing; fast on 14-core CPU (especially exported to ONNX INT8). |
| **`distilbert-base-uncased`** *(Fast CPU fallback)* | ~66M params (~260 MB) | Lighter fine-tuned text encoder | ~2x faster on CPU than RoBERTa/DeBERTa-base; widely cited in phishing literature. |
| **`BAAI/bge-small-en-v1.5` / `all-MiniLM-L6-v2`** | ~90–130 MB | Frozen sentence embeddings | Zero transformer fine-tuning needed; generates compact semantic features fast on CPU. |
| **`ealvaradob/bert-finetuned-phishing`** | BERT-base/large checkpoint | Quick off-the-shelf comparison baseline | Already fine-tuned on phishing text/URLs; good sanity baseline, though still requires out-of-sample testing on your own holdouts. |
| **3B–7B Local LLMs (`Llama-3.2-3B`, `Qwen2.5-3B`)** | ~1.5–4.5+ GB quantized | *Not recommended on CPU* | 10–50x slower per email without CUDA, ~5x higher RAM usage, and worse calibrated probabilities than a fine-tuned encoder. |

### Recommended Architecture: Hybrid (Do Not Replace the 65 Features)

A text-only transformer cannot read `SPF/DKIM/DMARC` pass/fail headers, `Return-Path` mismatches, URL IP/punycode structure, attachment extensions, or per-sender history. The strongest architecture keeps PhishLens's 65 structural features and adds the fine-tuned `deberta-v3-small` phishing probability as a **semantic signal** (either as an extra feature inside the tabular model with out-of-fold predictions, or as a second-stage verifier on `MEDIUM` `18–75` and borderline emails).

---

## 4. Literature Benchmarks vs. PhishLens Out-of-Sample Reality

Why do public papers and GitHub repos often show **94–95%+**, while PhishLens's headline card shows **74.6%–82.5% F1**?

1. **PhishLens already scores `97.5%` on the standard benchmark:** On the grouped corpus test split (`9,628` held-out messages), the released `hist_gradient_boosting-corpus-20261209-s7` scores **`97.5%` accuracy**, **`97.5%` macro F1**, and **`99.6%` ROC-AUC** (shown in the collapsed *Training metrics* dropdown on the Model tab).
2. **The front card measures a much harder test:** PhishLens promotes its **strict cross-inbox + future-year out-of-sample test** (`3,240` unseen 2025–2026 emails from `mailbox-second` + `787` 2024–2025 Nazario phishing emails), where false positives are `0.5%–1.0%`, `ROC-AUC` is `97.3%`, `PR-AUC` is `91.6%`, `combined F1@band(17)` is `82.5%`, and `recall@band` is `73.2%`.
3. **Commercial scanners use external live telemetry:** Enterprise gateways pair static classification with live URL blocklists, domain-age feeds, headless link sandboxes, and global sender reputation.

---

## 5. Cloud vs. Local Demo Setup (Vercel, Render, Supabase & Chrome Extension)

| Scenario | Vercel & Render | Supabase Auth | Gmail Extension (`extension/`) |
|---|---|---|---|
| **Normal cloud usage (`main`)** | Untouched (`main` stays lightweight) | Active | Points to Render + Vercel (`extension/src/sw/config.js`) |
| **Local base-model demo (recommended)** | Untouched (stay on `exp/deberta-hybrid` branch) | Active (`AUTH_MODE=supabase` in `backend/.env`) | Optionally edit `extension/src/sw/config.js` locally to `http://localhost:8000` & `http://localhost:5173`, reload in `chrome://extensions` (**never commit/push localhost edits to `main`**) |
| **100% offline local demo (no extension)** | Untouched | Set `PHISHLENS_AUTH_MODE=disabled` in `backend/.env`; clear `VITE_SUPABASE_*` in `frontend/.env` | Disabled (extension syncs login via Supabase) |

Do **not** tunnel your laptop backend to Vercel unless external reviewers must hit the public Vercel URL against your laptop's heavy model; running `.\backend.ps1` + `.\frontend.ps1` at `http://localhost:5173` is faster and avoids tunnel drops during a viva.

---

## 6. Do You Need to Install the Model? (Step-by-Step Local Installation)

Yes—if you want to run or experiment with `microsoft/deberta-v3-small` locally on your laptop, install it into an **isolated Python virtual environment** (`.venv-local`) on an experiment branch so `backend/.venv` and `backend/requirements.txt` remain clean and Render-safe.

### Step 1: Close heavy apps & switch to an experiment branch
Close browsers/background apps to free RAM (aim for `6+ GB` free), then create/switch to the local experiment branch:

```powershell
git checkout main
git checkout -b exp/deberta-hybrid
```

### Step 2: Create a separate local ML environment (`backend/.venv-local`)
Do **not** install `torch` or `transformers` into `backend/.venv` or `backend/requirements.txt`:

```powershell
cd backend
py -3.11 -m venv .venv-local
.\.venv-local\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install transformers datasets accelerate onnxruntime
```

### Step 3: Download and verify `microsoft/deberta-v3-small` locally
Run this one-time command (downloads `~550 MB` into `%USERPROFILE%\.cache\huggingface\hub\`):

```powershell
python -c "from transformers import AutoTokenizer, AutoModelForSequenceClassification; tok = AutoTokenizer.from_pretrained('microsoft/deberta-v3-small'); m = AutoModelForSequenceClassification.from_pretrained('microsoft/deberta-v3-small', num_labels=2); print('Loaded:', m.config.model_type, sum(p.numel() for p in m.parameters()))"
```

### Step 4: Run the local app (without touching cloud)

```powershell
# Terminal 1 (from backend/ with .venv-local active)
python -m uvicorn app.main:app --reload --port 8000

# Terminal 2 (from repo root)
.\frontend.ps1
```

---

## 7. Action Checklist (What You Need to Do From Your Side)

1. **Verify the current live deployment:** Check `https://phishlens-api-6esn.onrender.com/api/model` and the Model tab on `https://phishlens-gules.vercel.app` to confirm `hist_gradient_boosting-corpus-20261209-s7` and `17 / 76` thresholds are live (and make sure Render's dashboard doesn't override `PHISHLENS_BAND_LOW_MAX=29` / `PHISHLENS_BAND_HIGH_MIN=70`).
2. **Before running local transformer training:** Free RAM by closing unneeded tabs/apps, then follow Section 6 (`exp/deberta-hybrid` + `.venv-local`).
3. **Protect `main`:** Never run `git merge exp/deberta-hybrid` into `main`, and never commit `localhost` URLs inside `extension/src/sw/config.js` to `main`.
4. **Academic / evaluation items still on your side ([18-open-manual-actions.md](18-open-manual-actions.md)):**
   - Obtain one **non-Gmail** mailbox export (Outlook / Microsoft 365 / Yahoo) into `backend/data/raw/mailbox-second/` to measure cross-provider generalization.
   - Run the user study ([14-user-study.md](14-user-study.md)) and 100-explanation manual audit for the final report/defense.
