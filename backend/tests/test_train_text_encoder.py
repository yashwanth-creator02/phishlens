"""Tests for group-KFold out-of-fold DeBERTa training without leakage."""
from __future__ import annotations

import hashlib
import numpy as np

from training.synthetic import Sample
from training.train_text_encoder import generate_oof_scores, load_nlp_cache, score_samples_hybrid


def test_generate_oof_scores_never_predicts_with_fold_that_trained_on_row():
    texts = [f"msg {i}" for i in range(12)]
    y = np.array([0, 1] * 6)
    groups = np.array([f"g{i // 2}" for i in range(12)])
    fit_idx = np.arange(8)
    calls = []

    def fake_trainer(tr_texts, tr_y, val_texts, save_dir=None):
        calls.append((list(tr_texts), list(val_texts), save_dir))
        assert set(tr_texts).isdisjoint(set(val_texts))
        return np.full(len(val_texts), float(np.mean(tr_y)))

    scores = generate_oof_scores(
        texts, y, groups, fit_idx, n_splits=2, trainer_fn=fake_trainer, encoder_out_dir="out_enc"
    )
    assert scores.shape == (12,)
    assert all(0.0 <= s <= 1.0 for s in scores)
    # 2 OOF folds on fit_idx (each saves nothing) + 1 full-fit fold for val/test (saves encoder)
    assert len(calls) == 3
    assert calls[0][2] is None
    assert calls[1][2] is None
    assert calls[2][2] == "out_enc"
    assert set(calls[2][0]) == set(texts[:8])
    assert set(calls[2][1]) == set(texts[8:])


def test_load_nlp_cache_and_score_samples_hybrid_uses_cache_hits(tmp_path):
    raw_ok = b"From: a@example.com\r\nSubject: Hello\r\n\r\nBody text\r\n"
    raw_empty = b"From: b@example.com\r\n\r\n"
    sha_ok = hashlib.sha256(raw_ok).hexdigest()
    csv_path = tmp_path / "cache.csv"
    csv_path.write_text(f"sha256,nlp_phish_prob\n{sha_ok},0.91\n", encoding="utf-8")

    cache = load_nlp_cache([csv_path])
    assert cache[sha_ok] == 0.91

    samples = [
        Sample(raw=raw_ok, label=1, group="example.com", profile=None, domain_age=None),
        Sample(raw=raw_empty, label=0, group="example.com", profile=None, domain_age=None),
    ]
    cols = score_samples_hybrid(samples, text_model_dir=None, nlp_cache=cache)
    assert cols.shape == (2, 2)
    assert cols[0, 0] == 0.91 and cols[0, 1] == 0.0
    assert cols[1, 0] == 0.5 and cols[1, 1] == 1.0
