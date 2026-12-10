import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ModelPage from "./Model";
import { api } from "../api/client";
import type { ModelInfo } from "../types";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      model: vi.fn(),
    },
  };
});

const fullModel: ModelInfo = {
  version_tag: "xgboost-corpus-20261207-s7",
  algorithm: "xgboost",
  trained_at: "2026-12-07T21:40:00",
  data_source: "corpus: phish=nazario+ceas08+nigerian legit=spamassassin+ceas08",
  n_features: 65,
  n_samples: 49754,
  split: { fit: 31500, validation: 6754, test: 11500, mode: "grouped" },
  metrics: {
    accuracy: 0.966,
    precision: 0.964,
    recall: 0.971,
    f1_phish: 0.967,
    f1_macro: 0.966,
    fpr: 0.039,
    roc_auc: 0.994,
    pr_auc: 0.993,
    brier: 0.025,
  },
  candidates: [
    {
      name: "logistic_regression",
      selected: false,
      calibration: "sigmoid on the validation split",
      params: { max_iter: 2000, class_weight: "balanced" },
      test: {
        accuracy: 0.912,
        precision: 0.905,
        recall: 0.921,
        f1_phish: 0.913,
        f1_macro: 0.912,
        fpr: 0.097,
        roc_auc: 0.968,
        pr_auc: 0.965,
        brier: 0.068,
      },
    },
    {
      name: "random_forest",
      selected: false,
      calibration: "sigmoid on the validation split",
      params: { n_estimators: 300, max_depth: 12 },
      test: {
        accuracy: 0.951,
        precision: 0.948,
        recall: 0.955,
        f1_phish: 0.951,
        f1_macro: 0.951,
        fpr: 0.052,
        roc_auc: 0.989,
        pr_auc: 0.987,
        brier: 0.036,
      },
    },
    {
      name: "extra_trees",
      selected: false,
      calibration: "sigmoid on the validation split",
      params: { n_estimators: 300 },
      test: {
        accuracy: 0.949,
        precision: 0.945,
        recall: 0.954,
        f1_phish: 0.949,
        f1_macro: 0.949,
        fpr: 0.056,
        roc_auc: 0.988,
        pr_auc: 0.986,
        brier: 0.038,
      },
    },
    {
      name: "hist_gradient_boosting",
      selected: false,
      calibration: "sigmoid on the validation split",
      params: { max_iter: 300, max_depth: 4 },
      test: {
        accuracy: 0.962,
        precision: 0.96,
        recall: 0.965,
        f1_phish: 0.962,
        f1_macro: 0.962,
        fpr: 0.041,
        roc_auc: 0.993,
        pr_auc: 0.992,
        brier: 0.027,
      },
    },
    {
      name: "xgboost",
      selected: true,
      calibration: "sigmoid on the validation split",
      params: { n_estimators: 300, max_depth: 4 },
      test: {
        accuracy: 0.966,
        precision: 0.964,
        recall: 0.971,
        f1_phish: 0.967,
        f1_macro: 0.966,
        fpr: 0.039,
        roc_auc: 0.994,
        pr_auc: 0.993,
        brier: 0.025,
      },
    },
  ],
  ensemble: {
    members: [
      "logistic_regression",
      "random_forest",
      "extra_trees",
      "hist_gradient_boosting",
      "xgboost",
    ],
    aggregation: "mean of calibrated probabilities",
    test: {
      accuracy: 0.968,
      precision: 0.967,
      recall: 0.97,
      f1_phish: 0.968,
      f1_macro: 0.968,
      fpr: 0.034,
      roc_auc: 0.995,
      pr_auc: 0.994,
      brier: 0.024,
    },
    paired_vs_selected: { a_right_only: 42, b_right_only: 29, p_value: 0.1604 },
  },
  band_thresholds: { low_max: 17, high_min: 76 },
  out_of_sample: {
    measured_on: "unseen second mailbox and Nazario 2024-2025",
    threshold: "p >= 0.50",
    recall: 0.812,
    fpr: 0.024,
    f1_pooled: 0.855,
    domain_macro_fpr: 0.049,
    roc_auc: 0.971,
    pr_auc: 0.921,
    band_boundary: { threshold: "score > 17 (p >= 0.18)", recall: 0.831, fpr: 0.032, f1_pooled: 0.825 },
    source: "docs/22-training-methodology-and-measurements.md",
  },
};

describe("ModelPage", () => {
  it("renders all five candidates with full metrics and ensemble summary", async () => {
    vi.mocked(api.model).mockResolvedValueOnce(fullModel);
    render(
      <MemoryRouter>
        <ModelPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("xgboost (active)")).toBeInTheDocument();
    expect(screen.getByText("logistic_regression")).toBeInTheDocument();
    expect(screen.getByText("random_forest")).toBeInTheDocument();
    expect(screen.getByText("extra_trees")).toBeInTheDocument();
    expect(screen.getByText("hist_gradient_boosting")).toBeInTheDocument();
    // Full metric columns in candidates table
    expect(screen.getByRole("columnheader", { name: "Accuracy" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Precision" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "PR-AUC" })).toBeInTheDocument();
    // Ensemble evaluation-only summary
    expect(screen.getByText("Ensemble aggregate (eval only)")).toBeInTheDocument();
    expect(screen.getByText(/0\.1604/)).toBeInTheDocument();
    // Dynamic out-of-sample figures and server thresholds
    expect(screen.getByText(/81\.2%/)).toBeInTheDocument();
    expect(screen.getByText(/2\.4%/)).toBeInTheDocument();
    expect(screen.getByText("domain_macro_fpr (band)")).toBeInTheDocument();
    expect(screen.getByText("LOW (0 - 17)")).toBeInTheDocument();
    expect(screen.getByText("HIGH (76 - 100)")).toBeInTheDocument();
    expect(screen.getByText(/sigmoid-calibrated on validation/i)).toBeInTheDocument();

    // Measured out of sample is primary; internal training metrics are folded in a collapsed dropdown
    expect(screen.getByText("Measured out of sample")).toBeInTheDocument();
    const summary = screen.getByText(/Training metrics \(internal corpus test split/i);
    const details = summary.closest("details");
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute("open");
    fireEvent.click(summary);
    expect(details).toHaveAttribute("open");
    expect(screen.getByText("f1_phish")).toBeInTheDocument();

    // Semantic DeBERTa-v3-small hybrid section renders benchmark figures and local-only boundary
    expect(screen.getByText("Semantic hybrid encoder (DeBERTa-v3-small)")).toBeInTheDocument();
    expect(screen.getByText("Local branch only (exp/deberta-hybrid)")).toBeInTheDocument();
    expect(screen.getByText("None (65 structural features only)")).toBeInTheDocument();
    expect(screen.getByText(/F1 macro 0\.987/)).toBeInTheDocument();
    expect(screen.getByText(/Recall@band 0\.788/)).toBeInTheDocument();
    expect(screen.getByText("385.2 ms median")).toBeInTheDocument();
  });

  it("highlights active DeBERTa hybrid metadata when a 67-feature model is served", async () => {
    vi.mocked(api.model).mockResolvedValueOnce({
      ...fullModel,
      version_tag: "extra_trees-corpus-20261210-s7",
      algorithm: "extra_trees",
      n_features: 67,
      text_encoder: {
        base_model: "microsoft/deberta-v3-small",
        max_length: 256,
        oof_splits: 3,
      },
    });
    render(
      <MemoryRouter>
        <ModelPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText("67-feature DeBERTa hybrid")).toBeInTheDocument();
    expect(screen.getByText("Active on this server")).toBeInTheDocument();
    expect(screen.getByText("microsoft/deberta-v3-small (max_length=256)")).toBeInTheDocument();
    expect(screen.getByText(/2 DeBERTa-v3-small NLP features/i)).toBeInTheDocument();
  });

  it("shows synthetic warning and hides out-of-sample table for demo models", async () => {
    vi.mocked(api.model).mockResolvedValueOnce({
      ...fullModel,
      version_tag: "random_forest-synthetic-20261207-s7",
      algorithm: "random_forest",
      data_source: "synthetic (pipeline check only, NOT a result)",
      out_of_sample: fullModel.out_of_sample,
    });
    render(
      <MemoryRouter>
        <ModelPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(/Bundled model is trained on synthetic data as a pipeline demonstration only/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Measured out of sample/i)).not.toBeInTheDocument();
  });
});
