"""Out-of-fold fine-tuning for microsoft/deberta-v3-small on fit-split email text.

Only fit-split messages train the encoder: each fit row receives an out-of-fold
probability from a GroupKFold model that never trained on that row or sender domain,
while validation and test rows are scored by a final encoder fitted on all of fit.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
from pathlib import Path
import tempfile
from typing import Callable, Sequence

import numpy as np
from sklearn.model_selection import GroupKFold, KFold

from app.features.nlp_scorer import format_email_text
from app.ingestion.email_parser import parse_email

DEFAULT_BASE_MODEL = "microsoft/deberta-v3-small"


def extract_sample_texts(samples: Sequence, max_chars: int = 4000) -> list[str]:
    """Extract normalized Subject+body strings from Sample objects."""
    texts: list[str] = []
    for sample in samples:
        parsed = parse_email(sample.raw)
        texts.append(format_email_text(parsed.subject, parsed.text_body, max_chars=max_chars))
    return texts


def load_nlp_cache(paths: Sequence[str | Path]) -> dict[str, float]:
    """Load precomputed sha256 -> nlp_phish_prob mappings from CSV files."""
    cache: dict[str, float] = {}
    for p in paths:
        with open(p, "r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            for row in reader:
                sha = (row.get("sha256") or "").strip()
                raw_prob = row.get("nlp_phish_prob")
                if not sha or raw_prob is None or raw_prob == "":
                    continue
                cache[sha] = max(0.0, min(1.0, float(raw_prob)))
    return cache


def score_samples_hybrid(
    samples: Sequence,
    text_model_dir: str | Path | None = None,
    nlp_cache: dict[str, float] | None = None,
    max_chars: int = 4000,
) -> np.ndarray:
    """Return (N, 2) [nlp_phish_prob, nlp_score_missing], reusing cached OOF/eval scores."""
    from app.features.nlp_scorer import DebertaTextScorer

    cache = nlp_cache or {}
    texts: list[str] = []
    probs = np.full(len(samples), float("nan"), dtype=float)
    miss_indices: list[int] = []
    miss_pairs: list[tuple[str, str]] = []

    for i, sample in enumerate(samples):
        parsed = parse_email(sample.raw)
        text = format_email_text(parsed.subject, parsed.text_body, max_chars=max_chars)
        texts.append(text)
        if not text:
            continue
        sha = hashlib.sha256(sample.raw).hexdigest()
        if sha in cache:
            probs[i] = cache[sha]
        else:
            miss_indices.append(i)
            miss_pairs.append((parsed.subject, parsed.text_body))

    if miss_indices:
        if text_model_dir is None:
            raise ValueError("NLP cache miss encountered and no text_model_dir provided")
        scorer = DebertaTextScorer(text_model_dir, max_chars=max_chars)
        scored = scorer.score_batch(miss_pairs)
        for idx, p in zip(miss_indices, scored):
            if p is not None:
                probs[idx] = p

    return build_nlp_feature_columns(texts, probs)


def build_nlp_feature_columns(texts: Sequence[str], probs: np.ndarray) -> np.ndarray:
    """Build (N, 2) array of [nlp_phish_prob, nlp_score_missing] with 0.5 neutral fallback."""
    n = len(texts)
    probs_arr = np.asarray(probs, dtype=float)
    out = np.empty((n, 2), dtype=float)
    for i, text in enumerate(texts):
        if text:
            p = float(probs_arr[i])
            if np.isfinite(p):
                out[i, 0] = max(0.0, min(1.0, p))
                out[i, 1] = 0.0
                continue
        out[i, 0] = 0.5
        out[i, 1] = 1.0
    return out


def fit_and_predict_deberta(
    tr_texts: list[str],
    tr_y: np.ndarray,
    eval_texts: list[str],
    *,
    save_dir: str | Path | None = None,
    base_model: str = DEFAULT_BASE_MODEL,
    epochs: float = 2.0,
    batch_size: int = 8,
    eval_batch_size: int = 16,
    max_length: int = 256,
    learning_rate: float = 2e-5,
    num_threads: int = 4,
    seed: int = 7,
) -> np.ndarray:
    """Fine-tune DeBERTa on (tr_texts, tr_y) and return P(phish) for eval_texts."""
    import torch
    from datasets import Dataset
    from transformers import (
        AutoModelForSequenceClassification,
        AutoTokenizer,
        DataCollatorWithPadding,
        Trainer,
        TrainingArguments,
    )

    torch.set_num_threads(max(1, int(num_threads)))
    non_empty = [(t, int(lbl)) for t, lbl in zip(tr_texts, tr_y) if t]
    if not non_empty or len({lbl for _, lbl in non_empty}) < 2:
        return np.full(len(eval_texts), 0.5, dtype=float)

    tokenizer = AutoTokenizer.from_pretrained(base_model)
    dtype = torch.float32 if not torch.cuda.is_available() else None
    model = AutoModelForSequenceClassification.from_pretrained(base_model, num_labels=2, dtype=dtype)

    train_ds = Dataset.from_dict({
        "text": [t for t, _ in non_empty],
        "label": [lbl for _, lbl in non_empty],
    })

    def _tokenize(batch):
        return tokenizer(batch["text"], truncation=True, max_length=max_length)

    tok_ds = train_ds.map(_tokenize, batched=True, remove_columns=["text"])
    collator = DataCollatorWithPadding(tokenizer=tokenizer)

    with tempfile.TemporaryDirectory(prefix="deberta_oof_") as tmp_dir:
        args = TrainingArguments(
            output_dir=tmp_dir,
            num_train_epochs=epochs,
            per_device_train_batch_size=batch_size,
            per_device_eval_batch_size=eval_batch_size,
            learning_rate=learning_rate,
            weight_decay=0.01,
            eval_strategy="no",
            save_strategy="no",
            logging_strategy="epoch",
            report_to="none",
            dataloader_num_workers=0,
            fp16=False,
            seed=seed,
        )
        trainer = Trainer(
            model=model,
            args=args,
            train_dataset=tok_ds,
            processing_class=tokenizer,
            data_collator=collator,
        )
        trainer.train()

    if save_dir is not None:
        dest = Path(save_dir)
        dest.mkdir(parents=True, exist_ok=True)
        model.save_pretrained(dest)
        tokenizer.save_pretrained(dest)

    out = np.full(len(eval_texts), 0.5, dtype=float)
    valid_idx = [i for i, t in enumerate(eval_texts) if t]
    if not valid_idx:
        return out

    model.eval()
    step = max(1, int(eval_batch_size))
    for start in range(0, len(valid_idx), step):
        chunk_idx = valid_idx[start:start + step]
        chunk_texts = [eval_texts[i] for i in chunk_idx]
        inputs = tokenizer(
            chunk_texts,
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=max_length,
        )
        with torch.no_grad():
            logits = model(**inputs).logits
            probs = torch.softmax(logits, dim=-1)[:, 1].tolist()
        for idx, prob in zip(chunk_idx, probs):
            out[idx] = max(0.0, min(1.0, float(prob)))
    return out


def generate_oof_scores(
    texts: Sequence[str],
    y: np.ndarray,
    groups: np.ndarray,
    fit_idx: np.ndarray,
    n_splits: int = 3,
    trainer_fn: Callable[..., np.ndarray] | None = None,
    encoder_out_dir: str | Path | None = None,
    seed: int = 7,
) -> np.ndarray:
    """Produce zero-leakage NLP scores for all rows: OOF on fit_idx, full-fit on val/test."""
    fit_idx = np.asarray(fit_idx, dtype=int)
    y_arr = np.asarray(y, dtype=int)
    groups_arr = np.asarray(groups)
    n_total = len(texts)
    scores = np.full(n_total, 0.5, dtype=float)

    fn = trainer_fn or (
        lambda tr_t, tr_y, ev_t, save_dir=None: fit_and_predict_deberta(
            tr_t, tr_y, ev_t, save_dir=save_dir, seed=seed
        )
    )

    fit_groups = groups_arr[fit_idx]
    unique_groups = len(set(fit_groups.tolist()))
    if unique_groups >= 2:
        eff_splits = min(max(2, int(n_splits)), unique_groups)
        splitter = GroupKFold(n_splits=eff_splits).split(fit_idx, y_arr[fit_idx], fit_groups)
    else:
        eff_splits = min(max(2, int(n_splits)), len(fit_idx))
        splitter = KFold(n_splits=eff_splits, shuffle=True, random_state=seed).split(fit_idx)

    for tr_rel, val_rel in splitter:
        tr_abs = fit_idx[tr_rel]
        val_abs = fit_idx[val_rel]
        tr_texts = [texts[i] for i in tr_abs]
        val_texts = [texts[i] for i in val_abs]
        preds = fn(tr_texts, y_arr[tr_abs], val_texts, save_dir=None)
        scores[val_abs] = np.clip(np.asarray(preds, dtype=float), 0.0, 1.0)

    fit_mask = np.zeros(n_total, dtype=bool)
    fit_mask[fit_idx] = True
    eval_idx = np.where(~fit_mask)[0]
    full_fit_texts = [texts[i] for i in fit_idx]
    eval_texts = [texts[i] for i in eval_idx]
    eval_preds = fn(full_fit_texts, y_arr[fit_idx], eval_texts, save_dir=encoder_out_dir)
    if len(eval_idx):
        scores[eval_idx] = np.clip(np.asarray(eval_preds, dtype=float), 0.0, 1.0)
    return scores


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source", choices=["synthetic", "corpus"], default="synthetic")
    ap.add_argument("--n", type=int, default=600)
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--n-splits", type=int, default=3)
    ap.add_argument("--phish-dir", nargs="+", default=None)
    ap.add_argument("--legit-dir", nargs="+", default=None)
    ap.add_argument("--legit-mailbox", nargs="+", default=None)
    ap.add_argument("--legit-until", default=None)
    ap.add_argument("--phish-until", default=None)
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--split", choices=["grouped", "temporal"], default="grouped")
    ap.add_argument("--out", default="models/text_encoder_run")
    args = ap.parse_args(argv)

    from training import corpus, synthetic
    from training.train import split_grouped, split_temporal

    if args.source == "synthetic":
        samples = synthetic.build_samples(n=args.n, seed=args.seed)
    else:
        phish = [s for d in (args.phish_dir or []) for s in corpus.load_dir(Path(d), 1)]
        legit = [s for d in (args.legit_dir or []) for s in corpus.load_dir(Path(d), 0)]
        mailbox = [s for p in (args.legit_mailbox or []) for s in corpus.load_mailbox(Path(p), label=0)]
        samples = phish + legit + mailbox
        if args.limit:
            samples = samples[: args.limit]

    y = np.asarray([s.label for s in samples], dtype=int)
    groups = np.asarray([s.group for s in samples])
    dates = [corpus.parse_date(s.date) for s in samples]
    if args.split == "temporal":
        fit_idx, _, _ = split_temporal(groups, dates)
    else:
        fit_idx, _, _ = split_grouped(groups, args.seed)

    texts = extract_sample_texts(samples)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    scores = generate_oof_scores(
        texts,
        y,
        groups,
        fit_idx,
        n_splits=args.n_splits,
        encoder_out_dir=out_dir / "text_encoder",
        seed=args.seed,
    )
    np.save(out_dir / "oof_scores.npy", scores)
    print(f"wrote {out_dir / 'text_encoder'} and oof_scores.npy ({len(scores)} rows)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
