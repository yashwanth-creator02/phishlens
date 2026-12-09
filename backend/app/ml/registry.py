"""Loads the serving model from <model_dir>/active/ (written by training/train.py).

Layout of a model directory:
    model.joblib        base classifier (sklearn / xgboost), used for prediction AND SHAP
    calibrator.joblib   optional isotonic calibrator mapping raw probability -> calibrated probability
    background.npy      small background sample for SHAP (linear models)
    meta.json           algorithm, version_tag, feature_names, metrics, reason_min_contribution, ...
"""
from __future__ import annotations

import json
import threading
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from app.features.feature_vector import FEATURE_NAMES, HYBRID_FEATURE_NAMES


class ModelNotAvailable(RuntimeError):
    pass


class SigmoidCalibrator:
    """Smooth Platt-style logistic calibrator over clipped log-odds of raw probabilities.

    Avoids the hard 0/1 step saturation of isotonic regression so HIGH-band scores keep
    ranking resolution for SHAP deletion faithfulness checks.
    """

    def __init__(self):
        from sklearn.linear_model import LogisticRegression

        self._lr = LogisticRegression(C=1.0)
        self._constant: float | None = None

    @staticmethod
    def _logits(p: np.ndarray) -> np.ndarray:
        clipped = np.clip(np.asarray(p, dtype=float), 1e-6, 1.0 - 1e-6)
        return np.log(clipped / (1.0 - clipped)).reshape(-1, 1)

    def fit(self, p: np.ndarray, y: np.ndarray) -> "SigmoidCalibrator":
        y_arr = np.asarray(y, dtype=int)
        if len(np.unique(y_arr)) < 2:
            self._constant = float(y_arr.mean()) if y_arr.size else 0.5
        else:
            self._constant = None
            self._lr.fit(self._logits(p), y_arr)
        return self

    def predict(self, p: np.ndarray) -> np.ndarray:
        p_arr = np.asarray(p, dtype=float)
        if self._constant is not None:
            return np.full(p_arr.shape, self._constant, dtype=float)
        return self._lr.predict_proba(self._logits(p_arr))[:, 1]


@dataclass
class ModelBundle:
    model: Any
    calibrator: Any | None
    meta: dict
    background: np.ndarray | None
    _explainer: Any = field(default=None, repr=False)

    @property
    def algorithm(self) -> str:
        return self.meta["algorithm"]

    @property
    def version_tag(self) -> str:
        return self.meta["version_tag"]

    @property
    def feature_names(self) -> list[str]:
        return list(self.meta.get("feature_names", FEATURE_NAMES))

    @property
    def is_hybrid(self) -> bool:
        return self.feature_names == HYBRID_FEATURE_NAMES

    def predict(self, vector: list[float]) -> tuple[float, float]:
        x = np.asarray([vector], dtype=float)
        p_raw = float(self.model.predict_proba(x)[0, 1])
        p_cal = float(self.calibrator.predict([p_raw])[0]) if self.calibrator is not None else p_raw
        return p_raw, min(1.0, max(0.0, p_cal))


_lock = threading.Lock()
_cache: dict[str, tuple[float, ModelBundle]] = {}


def load_model_dir(d: Path) -> ModelBundle:
    """Load a model directory that holds meta.json.

    Works for the active model and for a candidate model directory written by training/train.py,
    so a candidate can be evaluated before it is promoted.
    """
    d = Path(d)
    meta_path = d / "meta.json"
    if not meta_path.exists():
        raise ModelNotAvailable(
            f"No trained model found in {d}. Run `make train-demo` (synthetic data) or training/train.py.")
    meta = json.loads(meta_path.read_text())
    if meta["feature_names"] not in (FEATURE_NAMES, HYBRID_FEATURE_NAMES):
        raise ModelNotAvailable(
            "The model was trained with a different feature set than the running code "
            "(train/serve skew). Retrain the model.")
    model = joblib.load(d / "model.joblib")
    cal = joblib.load(d / "calibrator.joblib") if (d / "calibrator.joblib").exists() else None
    bg = np.load(d / "background.npy") if (d / "background.npy").exists() else None
    return ModelBundle(model=model, calibrator=cal, meta=meta, background=bg)


def load_active(model_dir: Path, text_model_dir: Path | None = None) -> ModelBundle:
    d = Path(model_dir) / "active"
    meta_path = d / "meta.json"
    if not meta_path.exists():
        raise ModelNotAvailable(
            f"No trained model found in {d}. Run `make train-demo` (synthetic data) or training/train.py.")
    mtime = meta_path.stat().st_mtime
    with _lock:
        hit = _cache.get(str(d))
        if hit and hit[0] == mtime:
            bundle = hit[1]
        else:
            bundle = load_model_dir(d)
            _cache[str(d)] = (mtime, bundle)
    if bundle.is_hybrid and text_model_dir is None:
        raise ModelNotAvailable(
            "The active hybrid model requires PHISHLENS_TEXT_MODEL_DIR to be configured.")
    if not bundle.is_hybrid and text_model_dir is not None:
        raise ModelNotAvailable(
            "PHISHLENS_TEXT_MODEL_DIR is configured, but the active model expects 65 features (train/serve skew).")
    return bundle


def clear_cache() -> None:
    with _lock:
        _cache.clear()
