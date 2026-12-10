export type Band = "LOW" | "MEDIUM" | "HIGH";

export interface Reason {
  rank: number;
  rule_key: string;
  group: string;
  contribution: number;
  sentence: string;
}

export interface AnalysisSummary {
  id: string;
  created_at: string;
  sender_address: string;
  sender_name: string;
  subject: string;
  scope: "direct" | "forward_attachment" | "forward_inline";
  risk_score: number;
  risk_band: Band;
  model_version: string;
}

export interface AnalysisDetail extends AnalysisSummary {
  probability: number;
  forwarded_by: string;
  auth: Record<string, string>;
  guidance: string;
  reasons: Reason[];
  links: { href: string; text: string }[];
  attachments: { filename: string; content_type: string; size: number; sha256: string }[];
  text_preview: string;
  headers: Record<string, string>;
  history_message_count: number;
}

export interface FeatureRow {
  name: string;
  group: string;
  value: number;
  contribution: number;
}

export interface ModelInfo {
  version_tag: string;
  algorithm: string;
  trained_at: string | null;
  metrics: Record<string, number>;
  data_source: string;
  n_features: number;
  n_samples?: number | null;
  split?: { fit?: number; validation?: number; test?: number; mode?: string } | null;
  candidates?: Array<{
    name: string;
    selected?: boolean;
    calibration?: string;
    params?: Record<string, string | number | boolean>;
    test?: Record<string, number>;
  }> | null;
  ensemble?: {
    members?: string[];
    aggregation?: string;
    test?: Record<string, number>;
    paired_vs_selected?: {
      a_right_only?: number;
      b_right_only?: number;
      p_value?: number;
    };
  } | null;
  operating_points?: Record<string, unknown> | null;
  band_thresholds?: { low_max: number; high_min: number } | null;
  out_of_sample?: {
    description?: string;
    measured_on?: string;
    threshold?: string;
    recall?: number;
    fpr?: number;
    f1_pooled?: number;
    domain_macro_fpr?: number;
    roc_auc?: number;
    pr_auc?: number;
    band_boundary?: {
      threshold?: string | number;
      recall?: number;
      fpr?: number;
      f1_pooled?: number;
    } | null;
    friend_holdout_2026?: {
      measured_on?: string;
      fpr?: number;
      band_fpr?: number;
      domain_macro_fpr?: number;
    } | null;
    source?: string;
  } | null;
  text_encoder?: {
    base_model?: string;
    max_length?: number;
    oof_splits?: number | null;
  } | null;
}

export interface Health {
  status: string;
  model_loaded: boolean;
  model?: string;
  detail?: string;
  auth_mode: string;
}

export interface ForwardingConfig {
  alias_domain: string;
  alias_pattern: string;
  inbound_configured: boolean;
}
