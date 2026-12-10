from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class ReasonOut(BaseModel):
    rank: int
    rule_key: str
    group: str
    contribution: float
    sentence: str


class AnalysisSummary(BaseModel):
    id: str
    created_at: datetime
    sender_address: str
    sender_name: str
    subject: str
    scope: str
    risk_score: int
    risk_band: str
    model_version: str


class FeatureOut(BaseModel):
    name: str
    group: str
    value: float
    contribution: float


class AttachmentOut(BaseModel):
    filename: str
    content_type: str
    size: int
    sha256: str


class AnalysisDetail(AnalysisSummary):
    probability: float
    forwarded_by: str
    auth: dict
    guidance: str
    reasons: list[ReasonOut]
    links: list[dict]
    attachments: list[AttachmentOut]
    text_preview: str
    headers: dict
    history_message_count: int = 0


class AnalysisList(BaseModel):
    items: list[AnalysisSummary]
    total: int


class PurgeOut(BaseModel):
    deleted: int


class ModelInfo(BaseModel):
    version_tag: str
    algorithm: str
    trained_at: str | None = None
    metrics: dict
    data_source: str
    n_features: int
    # Recorded at training time. The model card shows the test split's size, because a metric means
    # nothing without the set it was measured on.
    n_samples: int | None = None
    split: dict | None = None
    # One entry per fitted candidate: name, whether it was selected, its hyperparameters and its
    # calibrated test metrics. The card lists them so the served model is visible as one of several.
    candidates: list[dict] | None = None
    # Evaluation-only aggregate across calibrated candidates plus exact McNemar test vs selected model.
    ensemble: dict | None = None
    # Validation-derived FPR-budget thresholds (kept beside product band thresholds).
    operating_points: dict | None = None
    # Active server risk-band cutoffs (LOW <= low_max, HIGH >= high_min).
    band_thresholds: dict | None = None
    # Measured on mail outside the training corpora. The model card shows it beside the training
    # test-split figures, because those describe the corpus, not real mail.
    out_of_sample: dict | None = None
    # Opt-in local transformer encoder metadata (only present on 67-feature hybrid artifacts).
    text_encoder: dict | None = None


class AliasOut(BaseModel):
    address: str
    token: str


class ForwardingInfo(BaseModel):
    """What a visitor needs to know before they have an account.

    The alias itself is per account and cannot be published, so the domain and the
    shape of the address are what a login screen can show.
    """
    alias_domain: str
    alias_pattern: str
    inbound_configured: bool


class BaselineOut(BaseModel):
    sender: str
    message_count: int
    note: str
