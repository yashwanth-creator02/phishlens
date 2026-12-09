"""Verify local CPU PyTorch + transformers environment and cached microsoft/deberta-v3-small."""
from __future__ import annotations

import argparse
import os
import sys

DEFAULT_MODEL = "microsoft/deberta-v3-small"


def _rss_mb() -> float | None:
    try:
        import psutil

        return psutil.Process(os.getpid()).memory_info().rss / (1024 * 1024)
    except Exception:
        return None


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--num-threads", type=int, default=4)
    args = ap.parse_args(argv)

    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    torch.set_num_threads(args.num_threads)
    print(f"python={sys.version.split()[0]} torch={torch.__version__} cuda={torch.cuda.is_available()}")

    tokenizer = AutoTokenizer.from_pretrained(args.model)
    dtype = torch.float32 if not torch.cuda.is_available() else None
    model = AutoModelForSequenceClassification.from_pretrained(args.model, num_labels=2, dtype=dtype)
    model.eval()
    n_params = sum(p.numel() for p in model.parameters())

    sample = "Subject: Action required\n\nVerify your account immediately to avoid suspension."
    inputs = tokenizer(sample, return_tensors="pt", truncation=True, max_length=256)
    with torch.no_grad():
        logits = model(**inputs).logits
        probs = torch.softmax(logits, dim=-1)[0].tolist()

    if len(probs) != 2 or not (0.99 <= sum(probs) <= 1.01):
        print(f"unexpected probability output: {probs}", file=sys.stderr)
        return 1

    rss = _rss_mb()
    rss_str = f"{rss:.1f} MB" if rss is not None else "unknown"
    print(f"model={args.model} type={model.config.model_type} params={n_params:,} probs={[round(p, 4) for p in probs]} rss={rss_str}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
