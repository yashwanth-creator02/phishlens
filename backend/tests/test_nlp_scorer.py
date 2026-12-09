"""Tests for TextRiskScorer protocol, NullTextScorer, and DebertaTextScorer."""
from __future__ import annotations

from app.features.nlp_scorer import DebertaTextScorer, NullTextScorer, format_email_text


def test_null_text_scorer_returns_none():
    assert NullTextScorer().score("Hello", "Body") is None


def test_format_email_text_truncates_and_handles_empty():
    assert format_email_text("", "") == ""
    assert format_email_text("   \n\t ", "  ") == ""
    assert format_email_text("Hello", "") == "Subject: Hello"
    assert format_email_text("", "Just body") == "Just body"

    text = format_email_text("Subj", "word " * 5000, max_chars=200)
    assert text.startswith("Subject: Subj\n\n")
    assert len(text) <= 200


def test_deberta_scorer_uses_injected_predictor_and_fails_open():
    scorer = DebertaTextScorer(model_dir="unused", predictor=lambda text: 0.87)
    assert scorer.score("Urgent", "Verify now") == 0.87
    assert scorer.score("", "") is None

    clamped_hi = DebertaTextScorer(model_dir="unused", predictor=lambda text: 1.4)
    clamped_lo = DebertaTextScorer(model_dir="unused", predictor=lambda text: -0.2)
    assert clamped_hi.score("Subj", "Body") == 1.0
    assert clamped_lo.score("Subj", "Body") == 0.0

    def _boom(_text: str) -> float:
        raise RuntimeError("oom")

    broken = DebertaTextScorer(model_dir="unused", predictor=_boom)
    assert broken.score("Urgent", "Verify now") is None


def test_deberta_scorer_model_ref_preserves_hub_id_and_resolves_local_dir(tmp_path):
    hub_scorer = DebertaTextScorer(model_dir="microsoft/deberta-v3-small")
    assert hub_scorer._model_ref() == "microsoft/deberta-v3-small"

    local_dir = tmp_path / "enc"
    local_dir.mkdir()
    local_scorer = DebertaTextScorer(model_dir=local_dir)
    assert local_scorer._model_ref() == str(local_dir.resolve())
