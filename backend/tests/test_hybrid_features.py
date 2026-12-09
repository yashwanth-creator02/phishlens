"""Tests for opt-in 67-feature hybrid pipeline, gating, SHAP, faithfulness, and parity."""
from __future__ import annotations

import json

import joblib
import numpy as np
import pytest
from sklearn.linear_model import LogisticRegression

from app.explain.faithfulness import deletion_check
from app.explain.reasons import build_reasons
from app.explain.shap_engine import contributions
from app.features.common import ExtractionContext
from app.features.feature_vector import (
    FEATURE_NAMES,
    HYBRID_FEATURE_GROUP,
    HYBRID_FEATURE_NAMES,
    extract_all,
)
from app.features.nlp_scorer import DebertaTextScorer
from app.ingestion.email_parser import parse_email
from app.ml.registry import ModelNotAvailable, clear_cache, load_active, load_model_dir

RAW_EMAIL = (
    b"From: Billing <billing@example.com>\r\n"
    b"To: user@example.org\r\n"
    b"Subject: Review your invoice\r\n"
    b"\r\n"
    b"Please review the attached billing statement at your convenience.\r\n"
)

EMPTY_EMAIL = (
    b"From: sender@example.com\r\n"
    b"To: user@example.org\r\n"
    b"\r\n"
)


def test_default_extract_all_remains_65_features():
    parsed = parse_email(RAW_EMAIL)
    res = extract_all(parsed, ExtractionContext())
    assert len(res.vector) == 65
    assert "nlp_phish_prob" not in res.values
    assert "nlp" not in res.evidence


def test_hybrid_extract_all_returns_67_features_and_handles_missing():
    parsed = parse_email(RAW_EMAIL)
    ctx = ExtractionContext(text_scorer=DebertaTextScorer("unused", predictor=lambda _t: 0.82))
    res = extract_all(parsed, ctx, include_nlp=True)
    assert len(res.vector) == 67
    assert res.vector[:65] == extract_all(parsed, ExtractionContext()).vector
    assert res.values["nlp_phish_prob"] == pytest.approx(0.82)
    assert res.values["nlp_score_missing"] == 0.0
    assert HYBRID_FEATURE_GROUP["nlp_phish_prob"] == "nlp"
    assert res.evidence["nlp"]["has_text"] is True

    empty_res = extract_all(parse_email(EMPTY_EMAIL), ctx, include_nlp=True)
    assert empty_res.values["nlp_phish_prob"] == 0.5
    assert empty_res.values["nlp_score_missing"] == 1.0
    assert empty_res.evidence["nlp"]["has_text"] is False


def test_nlp_semantic_risk_reason_gating():
    contribs = {"nlp_phish_prob": 0.45}
    ev_ok = {"nlp": {"has_text": True}}

    reasons = build_reasons(
        contribs,
        {"nlp_phish_prob": 0.85, "nlp_score_missing": 0.0},
        ev_ok,
        top_k=5,
        min_contribution=0.05,
    )
    assert [r.rule_key for r in reasons] == ["nlp_semantic_risk"]
    assert reasons[0].group == "nlp"

    # Low probability (< 0.5) must not trigger semantic risk even if SHAP contrib > 0
    assert build_reasons(
        contribs,
        {"nlp_phish_prob": 0.35, "nlp_score_missing": 0.0},
        ev_ok,
        top_k=5,
        min_contribution=0.05,
    ) == []

    # Missing NLP score must not trigger semantic risk
    assert build_reasons(
        contribs,
        {"nlp_phish_prob": 0.85, "nlp_score_missing": 1.0},
        ev_ok,
        top_k=5,
        min_contribution=0.05,
    ) == []

    # Empty text must not trigger semantic risk
    assert build_reasons(
        contribs,
        {"nlp_phish_prob": 0.85, "nlp_score_missing": 0.0},
        {"nlp": {"has_text": False}},
        top_k=5,
        min_contribution=0.05,
    ) == []


def _write_dummy_bundle(root_dir, feature_names: list[str], tag: str = "dummy-s1"):
    active = root_dir / "active"
    active.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(7)
    X = rng.normal(size=(40, len(feature_names)))
    y = (X[:, -2] > 0).astype(int)
    clf = LogisticRegression().fit(X, y)
    joblib.dump(clf, active / "model.joblib")
    np.save(active / "background.npy", X[:10])
    (active / "meta.json").write_text(
        json.dumps({
            "version_tag": tag,
            "algorithm": "logistic_regression",
            "feature_names": feature_names,
        })
    )
    return active


def test_registry_enforces_hybrid_train_serve_parity_and_explains_67_features(tmp_path):
    clear_cache()
    active_67 = _write_dummy_bundle(tmp_path / "m67", HYBRID_FEATURE_NAMES, "hybrid-s1")
    bundle = load_model_dir(active_67)
    assert bundle.is_hybrid is True
    assert bundle.feature_names == HYBRID_FEATURE_NAMES

    # Serving guard: hybrid bundle requires text_model_dir
    with pytest.raises(ModelNotAvailable):
        load_active(tmp_path / "m67", text_model_dir=None)

    enc_dir = tmp_path / "enc"
    enc_dir.mkdir()
    loaded = load_active(tmp_path / "m67", text_model_dir=enc_dir)
    assert loaded.is_hybrid is True

    # Serving guard: 65-feature bundle rejects text_model_dir
    _write_dummy_bundle(tmp_path / "m65", FEATURE_NAMES, "std-s1")
    with pytest.raises(ModelNotAvailable):
        load_active(tmp_path / "m65", text_model_dir=enc_dir)

    # SHAP + faithfulness work on 67-feature vector
    vec = [0.0] * 65 + [0.9, 0.0]
    contribs = contributions(loaded, vec)
    assert len(contribs) == 67
    assert "nlp_phish_prob" in contribs
    del_res = deletion_check(loaded, vec, ["nlp_phish_prob"])
    assert del_res["n_features"] == 1
