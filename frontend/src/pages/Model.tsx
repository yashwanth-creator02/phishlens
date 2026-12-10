import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { useRefresh } from "@/lib/refresh";
import type { ModelInfo } from "@/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DebertaHybridCard } from "@/components/DebertaHybridCard";
import { Skeleton } from "@/components/ui/skeleton";

const fmt = (v?: number) =>
  typeof v === "number" ? v.toFixed(4) : "not measured";

export default function ModelPage() {
  const { refreshKey, setRefreshing } = useRefresh();
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setRefreshing(true);
    api
      .model()
      .then((m) => {
        if (!live) return;
        setModel(m);
        setError(null);
      })
      .catch((e) => {
        if (live) setError((e as Error).message);
      })
      .finally(() => {
        if (live) setRefreshing(false);
      });
    return () => {
      live = false;
      setRefreshing(false);
    };
  }, [refreshKey, setRefreshing]);

  const metricEntries = model ? Object.entries(model.metrics) : [];
  const isHybrid = model
    ? model.n_features === 67 || Boolean(model.text_encoder)
    : false;
  const textEncoderLabel = model?.text_encoder?.base_model
    ? `${model.text_encoder.base_model}${
        model.text_encoder.max_length
          ? ` (max_length=${model.text_encoder.max_length})`
          : ""
      }`
    : isHybrid
      ? "microsoft/deberta-v3-small"
      : "None (65 structural features only)";
  const hasOutOfSample = Boolean(
    model?.out_of_sample && !model.data_source.startsWith("synthetic"),
  );
  const lowMax = model?.band_thresholds?.low_max ?? 17;
  const highMin = model?.band_thresholds?.high_min ?? 76;
  const oosLabel =
    model?.out_of_sample?.measured_on ??
    model?.out_of_sample?.description ??
    "out-of-sample holdout";
  const calibrationText = model?.candidates?.[0]?.calibration?.toLowerCase() ?? "";
  const calibrationMethod = calibrationText.includes("sigmoid")
    ? "sigmoid"
    : calibrationText.includes("isotonic")
      ? "isotonic"
      : "calibrated";

  const trainingMetricsContent = model ? (
    <>
      {metricEntries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No metrics recorded for this model.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="caption-top border-b bg-muted/30 px-3 py-2 text-left text-xs text-muted-foreground">
              Metrics recorded at training time
              {model.split?.test
                ? ` on ${model.split.test.toLocaleString()} held-out messages (fit ${(
                    model.split.fit ?? 0
                  ).toLocaleString()}, validation ${(
                    model.split.validation ?? 0
                  ).toLocaleString()}, split by sender domain and campaign)`
                : ""}
            </caption>
            <thead>
              <tr className="border-b bg-muted/50 font-mono text-muted-foreground">
                <th scope="col" className="px-3 py-2 font-medium">
                  Metric
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Value
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-mono">
              {metricEntries.map(([name, value]) => (
                <tr key={name} className="hover:bg-muted/40">
                  <td className="px-3 py-2">{name}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {typeof value === "number"
                      ? value % 1 !== 0
                        ? value.toFixed(4)
                        : String(value)
                      : String(value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!model.candidates?.length && (
        <p className="text-xs text-muted-foreground">
          This artifact records a single model: it was trained before the
          candidate comparison was written into the artifact. Training fits
          five candidates (logistic_regression, random_forest, extra_trees,
          hist_gradient_boosting, xgboost) and the next training run records
          each one's calibrated figures here.
        </p>
      )}
    </>
  ) : null;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Model card
        </h1>
        <p className="text-sm text-muted-foreground">
          Active scoring model from <code className="font-mono">GET /api/model</code>:
          training source, metrics, band thresholds, and limitations.
        </p>
      </div>

      {error && (
        <Card className="border-[color-mix(in_srgb,var(--high)_40%,transparent)]">
          <CardContent>
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              Failed to load model information: {error}
            </p>
          </CardContent>
        </Card>
      )}

      {!model && !error && (
        <div className="space-y-3" role="status" aria-busy="true">
          <span className="sr-only">Loading model information...</span>
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}

      {model && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
            <Card aria-labelledby="model-identity-heading">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle id="model-identity-heading">Active model</CardTitle>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  {isHybrid ? "67-feature DeBERTa hybrid" : `${model.n_features}-feature classifier`}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5">
                <dl className="flex min-w-0 flex-col gap-2 text-sm">
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-b pb-2">
                    <dt className="shrink-0 text-muted-foreground">Algorithm</dt>
                    <dd className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                      {model.algorithm}
                    </dd>
                  </div>
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-b pb-2">
                    <dt className="shrink-0 text-muted-foreground">Version tag</dt>
                    <dd className="min-w-0 [overflow-wrap:anywhere]">
                      <code className="font-mono text-xs [overflow-wrap:anywhere]">
                        {model.version_tag}
                      </code>
                    </dd>
                  </div>
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-b pb-2">
                    <dt className="shrink-0 text-muted-foreground">Feature count</dt>
                    <dd className="font-mono tabular-nums">{model.n_features}</dd>
                  </div>
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-b pb-2">
                    <dt className="shrink-0 text-muted-foreground">Text encoder</dt>
                    <dd className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">
                      {textEncoderLabel}
                    </dd>
                  </div>
                  <div className="flex min-w-0 flex-wrap justify-between gap-x-4 gap-y-1 border-b pb-2">
                    <dt className="shrink-0 text-muted-foreground">Trained at</dt>
                    <dd className="min-w-0 text-xs [overflow-wrap:anywhere]">
                      {model.trained_at
                        ? new Date(model.trained_at).toLocaleString()
                        : "Not recorded"}
                    </dd>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 pt-1">
                    <dt className="text-muted-foreground">Training data source</dt>
                    <dd
                      className={cn(
                        "min-w-0 text-xs font-semibold [overflow-wrap:anywhere]",
                        model.data_source.startsWith("synthetic") &&
                          "text-[var(--high)]",
                      )}
                    >
                      {model.data_source}
                    </dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <h2 className="font-heading text-sm font-semibold">
                    Risk band thresholds
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Score is the calibrated probability scaled to 0-100. Bands are
                    configurable on the server and stored with each analysis.
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="rounded-lg border border-t-3 border-t-[var(--low)] bg-muted/30 p-3">
                      <div className="text-[11px] font-medium text-muted-foreground">
                        LOW (0 - {lowMax})
                      </div>
                      <div
                        className="mt-1 font-mono text-base font-semibold"
                        style={{ color: "var(--low)" }}
                      >
                        LOW
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        No strong warning signs.
                      </div>
                    </div>
                    <div className="rounded-lg border border-t-3 border-t-[var(--medium)] bg-muted/30 p-3">
                      <div className="text-[11px] font-medium text-muted-foreground">
                        MEDIUM ({lowMax + 1} - {highMin - 1})
                      </div>
                      <div
                        className="mt-1 font-mono text-base font-semibold"
                        style={{ color: "var(--medium)" }}
                      >
                        MEDIUM
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        Some warning signs.
                      </div>
                    </div>
                    <div className="rounded-lg border border-t-3 border-t-[var(--high)] bg-muted/30 p-3">
                      <div className="text-[11px] font-medium text-muted-foreground">
                        HIGH ({highMin} - 100)
                      </div>
                      <div
                        className="mt-1 font-mono text-base font-semibold"
                        style={{ color: "var(--high)" }}
                      >
                        HIGH
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        Very likely phishing.
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="font-heading text-sm font-semibold">Limitations</h2>
                  <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-muted-foreground">
                    <li className="text-foreground">
                      {model.data_source.startsWith("synthetic")
                        ? "Bundled model is trained on synthetic data as a pipeline demonstration only. Its metrics are not evidence of real-world phishing detection performance."
                        : "Reported metrics come from the recorded training run, on its own test split. Treat them as test-set figures, not a promise on new mail."}
                    </li>
                    {!model.data_source.startsWith("synthetic") && (
                      <li>
                        That test split is drawn from the same corpora as training and
                        roughly half of it is phishing, while a real inbox is a few
                        percent phishing. So precision on a balanced split is not
                        precision on an inbox, where false alarms scale with total
                        benign volume.
                        {typeof model.out_of_sample?.recall === "number" &&
                        typeof model.out_of_sample?.fpr === "number"
                          ? ` On unseen mail (${oosLabel}), recall is ${(model.out_of_sample.recall * 100).toFixed(1)}% at a ${(model.out_of_sample.fpr * 100).toFixed(1)}% false-positive rate (table at right).`
                          : ""}
                      </li>
                    )}
                    {!model.data_source.startsWith("synthetic") && (
                      <li>
                        Training mixes modern Gmail inboxes with historical public
                        corpora (SpamAssassin 2003, CEAS 2008, Nazario, Nigerian 419).
                        Out-of-sample generalization depends on whether the target
                        mailbox matches English mail and header conventions seen in
                        evaluation; non-Gmail providers (Outlook/Exchange) remain
                        untested.
                      </li>
                    )}
                    <li>
                      Sender history updates only from known-good uploads and LOW-risk
                      results. MEDIUM and HIGH messages never train the behavioural
                      profile.
                    </li>
                    <li>
                      Inline forwarding drops the original SPF, DKIM, and DMARC
                      headers, so those checks are reported as missing, not failed.
                    </li>
                    <li>
                      Attachments are scored by metadata only and are never opened,
                      executed, or rendered.
                    </li>
                    <li>
                      Reasons are shown only when an evidence rule verifies the claim
                      against the parsed email. A MEDIUM/HIGH result with no verified
                      reason uses a generic fallback.
                    </li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card aria-labelledby="model-metrics-heading">
              <CardHeader>
                <CardTitle id="model-metrics-heading">
                  {hasOutOfSample ? "Measured out of sample" : "Training metrics"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {hasOutOfSample && model.out_of_sample ? (
                  <>
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full border-collapse text-left text-xs">
                        <caption className="caption-top border-b bg-muted/30 px-3 py-2 text-left text-xs text-muted-foreground">
                          Measured out of sample, at{" "}
                          {model.out_of_sample.threshold ?? "the classifier threshold"}
                        </caption>
                        <thead>
                          <tr className="border-b bg-muted/50 font-mono text-muted-foreground">
                            <th scope="col" className="px-3 py-2 font-medium">
                              Metric
                            </th>
                            <th scope="col" className="px-3 py-2 font-medium">
                              Value
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border font-mono">
                          <tr className="hover:bg-muted/40">
                            <td className="px-3 py-2">fpr</td>
                            <td className="px-3 py-2">{fmt(model.out_of_sample.fpr)}</td>
                          </tr>
                          <tr className="hover:bg-muted/40">
                            <td className="px-3 py-2">recall</td>
                            <td className="px-3 py-2">
                              {fmt(model.out_of_sample.recall)}
                            </td>
                          </tr>
                          <tr className="hover:bg-muted/40">
                            <td className="px-3 py-2">f1 (both sets pooled)</td>
                            <td className="px-3 py-2">
                              {fmt(model.out_of_sample.f1_pooled)}
                            </td>
                          </tr>
                          <tr className="hover:bg-muted/40">
                            <td className="px-3 py-2">roc_auc</td>
                            <td className="px-3 py-2">
                              {fmt(model.out_of_sample.roc_auc)}
                            </td>
                          </tr>
                          <tr className="hover:bg-muted/40">
                            <td className="px-3 py-2">pr_auc</td>
                            <td className="px-3 py-2">
                              {fmt(model.out_of_sample.pr_auc)}
                            </td>
                          </tr>
                          {typeof model.out_of_sample.domain_macro_fpr === "number" && (
                            <tr className="hover:bg-muted/40">
                              <td className="px-3 py-2">domain_macro_fpr (band)</td>
                              <td className="px-3 py-2">
                                {fmt(model.out_of_sample.domain_macro_fpr)}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
                      Measured on {oosLabel}. At the{" "}
                      {model.out_of_sample.band_boundary?.threshold ?? "band"} band
                      boundary it is recall{" "}
                      {fmt(model.out_of_sample.band_boundary?.recall)} at a{" "}
                      {fmt(model.out_of_sample.band_boundary?.fpr)} false-positive rate
                      {typeof model.out_of_sample.band_boundary?.f1_pooled === "number"
                        ? ` (pooled F1 ${fmt(model.out_of_sample.band_boundary.f1_pooled)})`
                        : ""}
                      .
                      {model.out_of_sample.friend_holdout_2026
                        ? ` On ${model.out_of_sample.friend_holdout_2026.measured_on ?? "contributor 2026+ holdout"}: FPR@0.5 ${fmt(model.out_of_sample.friend_holdout_2026.fpr)}, FPR@band ${fmt(model.out_of_sample.friend_holdout_2026.band_fpr)} (macro ${fmt(model.out_of_sample.friend_holdout_2026.domain_macro_fpr)}).`
                        : ""}{" "}
                      Source: {model.out_of_sample.source}.
                    </p>
                    <details className="rounded-lg border bg-muted/20">
                      <summary className="cursor-pointer select-none rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        Training metrics (internal corpus test split
                        {model.split?.test
                          ? `, ${model.split.test.toLocaleString()} messages`
                          : ""}
                        {" — not field accuracy"})
                      </summary>
                      <div className="space-y-3 border-t p-3">
                        {trainingMetricsContent}
                      </div>
                    </details>
                  </>
                ) : (
                  trainingMetricsContent
                )}

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {model.data_source.startsWith("synthetic")
                    ? "Do not claim model quality from a synthetic demo model. Real-corpus evaluation is reported separately and is not shown as a product guarantee."
                    : "Out-of-sample figures measure mail outside the training corpora; the collapsed training split table comes from the corpora themselves. Every candidate model's figures sit below, and promotion gates are recorded in docs/22."}
                </p>
              </CardContent>
            </Card>
          </div>

          {model.candidates && model.candidates.length > 0 && (
            <Card aria-labelledby="candidates-heading">
              <CardHeader>
                <CardTitle id="candidates-heading">
                  Multi-model comparison (70/10/20 group split)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Every candidate shares the same fit, validation, and test partitions,
                  and each is{" "}
                  {calibrationMethod === "calibrated"
                    ? "calibrated on validation"
                    : `${calibrationMethod}-calibrated on validation`}
                  . Selection picks the highest validation macro F1 under the
                  false-positive ceiling; deployment serves only the active model (
                  <code className="font-mono">{model.algorithm}</code>) so SHAP
                  explanations stay single-path and fast.
                </p>
                <div
                  className="overflow-x-auto rounded-lg border"
                  tabIndex={0}
                  role="region"
                  aria-label="Multi-model candidate comparison"
                >
                  <table className="w-full border-collapse text-left text-xs">
                    <caption className="caption-top border-b bg-muted/30 px-3 py-2 text-left text-xs text-muted-foreground">
                      All fitted candidates and evaluation-only ensemble aggregate on
                      the test split
                    </caption>
                    <thead>
                      <tr className="border-b bg-muted/50 font-mono text-muted-foreground">
                        <th scope="col" className="px-3 py-2 font-medium">
                          Candidate
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Accuracy
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Precision
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Recall
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          F1 phish
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          F1 macro
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          FPR
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          ROC-AUC
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          PR-AUC
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Brier
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {model.candidates.map((c) => (
                        <tr
                          key={c.name}
                          className={cn(
                            "hover:bg-muted/40",
                            c.selected && "is-selected-row bg-muted/50",
                          )}
                        >
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5 font-mono font-medium">
                              <span>
                                {c.name}
                                {c.selected ? " (active)" : ""}
                              </span>
                              {c.selected && (
                                <Badge variant="secondary" className="text-[10px]">
                                  Served
                                </Badge>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {Object.entries(c.params ?? {})
                                .map(([k, v]) => `${k}=${v}`)
                                .join(", ")}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.accuracy)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.precision)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.recall)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.f1_phish)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.f1_macro)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.fpr)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.roc_auc)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.pr_auc)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(c.test?.brier)}
                          </td>
                        </tr>
                      ))}
                      {model.ensemble?.test && (
                        <tr className="bg-muted/20 font-medium">
                          <td className="px-3 py-2.5">
                            <div className="font-mono">
                              Ensemble aggregate (eval only)
                            </div>
                            <div className="mt-0.5 text-[11px] font-normal text-muted-foreground">
                              {model.ensemble.aggregation ??
                                "mean of calibrated probabilities"}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.accuracy)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.precision)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.recall)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.f1_phish)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.f1_macro)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.fpr)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.roc_auc)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.pr_auc)}
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            {fmt(model.ensemble.test.brier)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {model.ensemble?.paired_vs_selected && (
                  <p className="text-xs text-muted-foreground">
                    Exact McNemar test (ensemble aggregate vs{" "}
                    <code className="font-mono">{model.algorithm}</code>):{" "}
                    {model.ensemble.paired_vs_selected.a_right_only ?? 0} aggregate-only
                    vs {model.ensemble.paired_vs_selected.b_right_only ?? 0}{" "}
                    single-model-only correct predictions (
                    <code className="font-mono">
                      p = {fmt(model.ensemble.paired_vs_selected.p_value)}
                    </code>
                    ).
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <DebertaHybridCard
            activeIsHybrid={isHybrid}
            textEncoder={model.text_encoder}
          />

          <p className="text-xs text-muted-foreground">
            Feature contract: training and serving use the same{" "}
            <span className="font-mono">{model.n_features}</span>-feature vector in the
            same order
            {isHybrid
              ? " (65 structural features across six groups plus 2 DeBERTa-v3-small NLP features)"
              : " (65 core features; the opt-in 67-feature DeBERTa-v3-small hybrid benchmark is detailed above)"}
            . The model registry rejects artifacts whose feature names or text-encoder
            requirements do not match the serving code.
          </p>
        </>
      )}
    </div>
  );
}
