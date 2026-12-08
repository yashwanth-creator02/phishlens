"""The 70/20/10 split, the candidate set, and the aggregation of calibrated probabilities."""
from __future__ import annotations

from datetime import UTC, datetime, timedelta

import numpy as np

from app.core.config import Settings
from training import train
from training.evaluate_modern import score_members


def _groups(n: int) -> np.ndarray:
    return np.array([f"sender{i}.example" for i in range(n)])


def test_grouped_split_is_70_20_10_of_groups():
    groups = _groups(200)
    fit, val, test = train.split_grouped(groups, seed=7)
    assert (len(fit), len(val), len(test)) == (140, 20, 40)
    # No sender appears on two sides of a boundary.
    assert not (set(groups[fit]) & set(groups[val]))
    assert not (set(groups[test]) & (set(groups[fit]) | set(groups[val])))


def test_temporal_split_is_70_20_10_of_groups():
    # 100 senders, two messages each: the split counts groups, so the partitions must follow senders.
    groups = np.repeat(_groups(100), 2)
    start = datetime(2020, 1, 1, tzinfo=UTC)
    dates = [start + timedelta(days=i // 2) for i in range(len(groups))]
    fit, val, test = train.split_temporal(groups, dates)
    assert len(fit) == 140 and len(val) == 20 and len(test) == 40
    assert not (set(groups[fit]) & set(groups[test]))


def test_candidate_set_covers_the_documented_models():
    models = train.make_models(np.array([0, 1, 1, 0, 1]), seed=7)
    assert set(models) == {"logistic_regression", "random_forest", "extra_trees",
                           "hist_gradient_boosting", "xgboost"}
    assert all(hasattr(m, "predict_proba") for m in models.values())


def test_aggregate_rules_combine_calibrated_probabilities():
    probs = {"a": np.array([0.9, 0.2, 0.6]), "b": np.array([0.7, 0.3, 0.4])}
    out = train.aggregate(probs)
    np.testing.assert_allclose(out["mean"], [0.8, 0.25, 0.5])
    np.testing.assert_allclose(out["median"], [0.8, 0.25, 0.5])
    # A tie between the members votes phishing, which is the safe direction for a triage tool.
    np.testing.assert_allclose(out["vote"], [1.0, 0.0, 1.0])


def test_mcnemar_counts_only_the_disagreements():
    y = np.array([1, 1, 0, 0, 1, 0])
    good = np.array([0.9, 0.9, 0.1, 0.1, 0.9, 0.1])
    weak = np.array([0.9, 0.4, 0.1, 0.6, 0.9, 0.1])
    out = train.mcnemar(y, good, weak)
    # "good" is right where "weak" is wrong (rows 2 and 4), and never the other way round.
    assert out["a_right_only"] == 2
    assert out["b_right_only"] == 0
    assert 0.0 <= out["p_value"] <= 1.0


def test_score_members_reports_every_candidate_and_the_aggregate():
    class _Model:
        def __init__(self, p):
            self.p = np.asarray(p, dtype=float)

        def predict_proba(self, X):
            n = len(X)
            p = np.resize(self.p, n)
            return np.column_stack([1 - p, p])

    class _Identity:
        def predict(self, p):
            return np.asarray(p, dtype=float)

    members = {"m_high": (_Model([0.9, 0.9, 0.2, 0.2]), _Identity()),
               "m_low": (_Model([0.9, 0.1, 0.1, 0.1]), _Identity())}
    rows = score_members(members, np.zeros((4, 1)), None, Settings())
    assert set(rows) == {"m_high", "m_low", "aggregate_mean", "aggregate_median"}
    assert rows["m_high"]["fpr_at_probability_0_5"] == 0.5
    assert rows["m_low"]["fpr_at_probability_0_5"] == 0.25
    assert rows["aggregate_mean"]["fpr_at_probability_0_5"] == 0.5


def test_sigmoid_calibrator_fits_monotone_probabilities_without_hard_saturation():
    p_val = np.array([0.05, 0.1, 0.2, 0.8, 0.9, 0.99])
    y_val = np.array([0, 0, 0, 1, 1, 1])
    cal = train.fit_calibrator(p_val, y_val, method="sigmoid")
    preds = cal.predict(np.array([0.01, 0.5, 0.99]))
    assert preds[0] < preds[1] < preds[2]
    assert 0.0 < preds[0] and preds[2] < 1.0
