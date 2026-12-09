"""Opt-in local transformer text risk scorer (never imported with torch unless enabled)."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
import re
from typing import Callable, Protocol


_SPACE_RE = re.compile(r"[ \t\r\f\v]+")
_NEWLINE_RE = re.compile(r"\n{3,}")


def format_email_text(subject: str | None, body: str | None, max_chars: int = 4000) -> str:
    """Build deterministic subject+body text truncated for bounded CPU tokenization."""
    subj = _SPACE_RE.sub(" ", (subject or "").replace("\n", " ")).strip()
    clean_body = _NEWLINE_RE.sub("\n\n", _SPACE_RE.sub(" ", body or "")).strip()
    if not subj and not clean_body:
        return ""
    if subj and clean_body:
        combined = f"Subject: {subj}\n\n{clean_body}"
    elif subj:
        combined = f"Subject: {subj}"
    else:
        combined = clean_body
    return combined[:max_chars] if max_chars > 0 else ""


class TextRiskScorer(Protocol):
    """Protocol for semantic email-text risk scorers returning P(phish) in [0, 1] or None."""

    def score(self, subject: str, body: str) -> float | None: ...


class NullTextScorer:
    """Default no-op scorer used by the 65-feature pipeline and Render production."""

    def score(self, subject: str, body: str) -> float | None:
        return None


@lru_cache(maxsize=2)
def _load_hf_text_classifier(model_dir_str: str, num_threads: int):
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    torch.set_num_threads(max(1, int(num_threads)))
    tokenizer = AutoTokenizer.from_pretrained(model_dir_str)
    dtype = torch.float32 if not torch.cuda.is_available() else None
    model = AutoModelForSequenceClassification.from_pretrained(model_dir_str, dtype=dtype)
    model.eval()
    return torch, tokenizer, model


def _clamp_prob(value: float) -> float:
    return max(0.0, min(1.0, float(value)))


class DebertaTextScorer:
    """Lazy-loading, fail-open CPU text risk scorer backed by fine-tuned DeBERTa."""

    def __init__(
        self,
        model_dir: str | Path,
        max_length: int = 256,
        num_threads: int = 4,
        max_chars: int = 4000,
        predictor: Callable[[str], float] | None = None,
    ) -> None:
        self.model_dir = str(model_dir)
        self.max_length = int(max_length)
        self.num_threads = int(num_threads)
        self.max_chars = int(max_chars)
        self._predictor = predictor

    def _model_ref(self) -> str:
        p = Path(self.model_dir)
        return str(p.resolve()) if p.exists() else self.model_dir

    def _predict_text(self, text: str) -> float:
        if self._predictor is not None:
            return float(self._predictor(text))
        torch, tokenizer, model = _load_hf_text_classifier(
            self._model_ref(),
            self.num_threads,
        )
        inputs = tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=self.max_length,
        )
        with torch.no_grad():
            logits = model(**inputs).logits
            return float(torch.softmax(logits, dim=-1)[0, 1].item())

    def score(self, subject: str, body: str) -> float | None:
        text = format_email_text(subject, body, max_chars=self.max_chars)
        if not text:
            return None
        try:
            return _clamp_prob(self._predict_text(text))
        except Exception:
            return None

    def score_batch(self, items: list[tuple[str, str]], batch_size: int = 16) -> list[float | None]:
        """Score a batch of (subject, body) pairs with bounded CPU memory."""
        texts = [format_email_text(subj, body, max_chars=self.max_chars) for subj, body in items]
        out: list[float | None] = [None] * len(texts)
        valid_idx = [i for i, t in enumerate(texts) if t]
        if not valid_idx:
            return out

        if self._predictor is not None:
            for i in valid_idx:
                try:
                    out[i] = _clamp_prob(self._predictor(texts[i]))
                except Exception:
                    out[i] = None
            return out

        try:
            torch, tokenizer, model = _load_hf_text_classifier(
                self._model_ref(),
                self.num_threads,
            )
            step = max(1, int(batch_size))
            for start in range(0, len(valid_idx), step):
                chunk_idx = valid_idx[start:start + step]
                chunk_texts = [texts[i] for i in chunk_idx]
                inputs = tokenizer(
                    chunk_texts,
                    return_tensors="pt",
                    padding=True,
                    truncation=True,
                    max_length=self.max_length,
                )
                with torch.no_grad():
                    logits = model(**inputs).logits
                    probs = torch.softmax(logits, dim=-1)[:, 1].tolist()
                for idx, prob in zip(chunk_idx, probs):
                    out[idx] = _clamp_prob(prob)
        except Exception:
            for i in valid_idx:
                if out[i] is None:
                    out[i] = self.score(items[i][0], items[i][1])
        return out
