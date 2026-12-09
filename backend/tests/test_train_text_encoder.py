"""Tests for group-KFold out-of-fold DeBERTa training without leakage."""
from __future__ import annotations

import numpy as np

from training.train_text_encoder import generate_oof_scores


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
