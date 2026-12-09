"""Assemble the six feature modules into one ordered vector.

THIS MODULE IS IMPORTED BY BOTH THE API AND THE TRAINING SCRIPTS. Feature logic exists exactly once
(train/serve parity, see docs/decisions/ADR-003)."""
from __future__ import annotations

from dataclasses import dataclass, field

from app.ingestion.email_parser import ParsedEmail

from . import (action_features, attachment_features, behavioral_features, header_features, text_features,
               url_features)
from .common import ExtractionContext, clip
from .nlp_scorer import format_email_text

MODULES = [header_features, url_features, text_features, action_features, attachment_features, behavioral_features]
FEATURE_NAMES: list[str] = [n for m in MODULES for n in m.NAMES]
FEATURE_GROUP: dict[str, str] = {n: m.GROUP for m in MODULES for n in m.NAMES}
GROUPS = [m.GROUP for m in MODULES]
assert len(FEATURE_NAMES) == len(set(FEATURE_NAMES)), "duplicate feature names"

NLP_FEATURE_NAMES: list[str] = ["nlp_phish_prob", "nlp_score_missing"]
HYBRID_FEATURE_NAMES: list[str] = FEATURE_NAMES + NLP_FEATURE_NAMES
HYBRID_FEATURE_GROUP: dict[str, str] = {**FEATURE_GROUP, **{n: "nlp" for n in NLP_FEATURE_NAMES}}
HYBRID_GROUPS: list[str] = [*GROUPS, "nlp"]


@dataclass
class FeatureResult:
    values: dict[str, float]
    evidence: dict[str, dict]
    vector: list[float] = field(default_factory=list)
    urgency: float = 0.0
    link_domains: set[str] = field(default_factory=set)


def extract_all(p: ParsedEmail, ctx: ExtractionContext, include_nlp: bool = False) -> FeatureResult:
    values: dict[str, float] = {}
    evidence: dict[str, dict] = {}
    for m in (header_features, url_features, text_features, action_features, attachment_features):
        f, ev = m.extract(p, ctx)
        values.update(f)
        evidence[m.GROUP] = ev
    urgency = values["urgency_score"]
    link_domains = set(evidence["url"].get("domains", []))
    f, ev = behavioral_features.extract(p, ctx, urgency, link_domains)
    values.update(f)
    evidence["behaviour"] = ev
    missing = [n for n in FEATURE_NAMES if n not in values]
    assert not missing, f"modules did not produce: {missing}"
    names = FEATURE_NAMES
    if include_nlp:
        has_text = bool(format_email_text(p.subject, p.text_body))
        prob = ctx.text_scorer.score(p.subject, p.text_body) if has_text else None
        if prob is None:
            values["nlp_phish_prob"] = 0.5
            values["nlp_score_missing"] = 1.0
            evidence["nlp"] = {"score": None, "missing": True, "has_text": has_text}
        else:
            p_val = clip(float(prob), 0.0, 1.0)
            values["nlp_phish_prob"] = p_val
            values["nlp_score_missing"] = 0.0
            evidence["nlp"] = {"score": p_val, "missing": False, "has_text": has_text}
        names = HYBRID_FEATURE_NAMES
    return FeatureResult(values=values, evidence=evidence, vector=[values[n] for n in names],
                         urgency=urgency, link_domains=link_domains)
