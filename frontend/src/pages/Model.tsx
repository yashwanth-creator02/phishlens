import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { ModelInfo } from "../types";
import "../styles/report.css";

const fmt = (v?: number) => (typeof v === "number" ? v.toFixed(4) : "not measured");

export default function ModelPage() {
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.model().then(setModel).catch((e) => setError((e as Error).message));
  }, []);

  const metricEntries = model ? Object.entries(model.metrics) : [];

  return (
    <>
      <div className="row" style={{ alignItems: "baseline", marginBottom: "8px" }}>
        <div>
          <h1>Model card</h1>
          <p className="muted">
            Active scoring model from <code className="mono">GET /api/model</code>: training source,
            metrics, band thresholds, and limitations.
          </p>
        </div>
        <button className="secondary" onClick={() => window.location.reload()} type="button">
          Refresh
        </button>
      </div>

      {error && (
        <div className="card high">
          <p className="error" role="alert">
            Failed to load model information: {error}
          </p>
        </div>
      )}

      {!model && !error && (
        <p className="muted pad" role="status">
          Loading model information...
        </p>
      )}

      {model && (
        <>
          <div className="model-grid">
            <section className="card" aria-labelledby="model-identity-heading">
              <h2 id="model-identity-heading" style={{ marginTop: 0 }}>
                Active model
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div>
                  Algorithm: <strong>{model.algorithm}</strong>
                </div>
                <div>
                  Version tag: <code className="mono">{model.version_tag}</code>
                </div>
                <div>
                  Feature count: <span className="mono">{model.n_features}</span>
                </div>
                <div>
                  Trained at:{" "}
                  {model.trained_at ? new Date(model.trained_at).toLocaleString() : "Not recorded"}
                </div>
                <div className={model.data_source.startsWith("synthetic") ? "error" : undefined}>
                  Training data source: <strong>{model.data_source}</strong>
                </div>
              </div>

              <h3 style={{ marginTop: "24px" }}>Risk band thresholds</h3>
              <p className="muted" style={{ fontSize: "0.9rem" }}>
                Score is the calibrated probability scaled to 0-100. Bands are configurable on the
                server and stored with each analysis.
              </p>
              <div className="threshold-row">
                <div className="threshold-card">
                  <div className="stat-label">LOW (0 - 29)</div>
                  <div className="threshold-value" style={{ color: "var(--low)" }}>
                    LOW
                  </div>
                  <div className="muted" style={{ fontSize: "0.9rem" }}>
                    No strong warning signs.
                  </div>
                </div>
                <div className="threshold-card">
                  <div className="stat-label">MEDIUM (30 - 69)</div>
                  <div className="threshold-value" style={{ color: "var(--medium)" }}>
                    MEDIUM
                  </div>
                  <div className="muted" style={{ fontSize: "0.9rem" }}>
                    Some warning signs.
                  </div>
                </div>
                <div className="threshold-card">
                  <div className="stat-label">HIGH (70 - 100)</div>
                  <div className="threshold-value" style={{ color: "var(--high)" }}>
                    HIGH
                  </div>
                  <div className="muted" style={{ fontSize: "0.9rem" }}>
                    Strong warning signs.
                  </div>
                </div>
              </div>

              <h3 style={{ marginTop: "24px" }}>Limitations</h3>
              <ul className="plain" style={{ listStyle: "disc", paddingLeft: "20px" }}>
                <li>
                  {model.data_source.startsWith("synthetic")
                    ? "Bundled model is trained on synthetic data as a pipeline demonstration only. Its metrics are not evidence of real-world phishing detection performance."
                    : "Reported metrics come from the recorded training run, on its own test split. Treat them as test-set figures, not a promise on new mail."}
                </li>
                {!model.data_source.startsWith("synthetic") && (
                  <li>
                    That test split is drawn from the same corpora as training and roughly half of it is
                    phishing, while a real inbox is a few percent phishing. So the precision above is not
                    precision on an inbox: at a ~2% false-positive rate, mail that is 2% phishing yields
                    roughly one true alarm for every two false ones.
                    {typeof model.out_of_sample?.recall === "number" &&
                    typeof model.out_of_sample?.fpr === "number"
                      ? ` On unseen mail (${model.out_of_sample.measured_on ?? "out-of-sample holdout"}), recall is ${(model.out_of_sample.recall * 100).toFixed(1)}% at a ${(model.out_of_sample.fpr * 100).toFixed(1)}% false-positive rate (table at right).`
                      : ""}
                  </li>
                )}
                {!model.data_source.startsWith("synthetic") && (
                  <li>
                    Training mixes one primary modern inbox with historical public corpora (SpamAssassin
                    2003, CEAS 2008, Nazario, Nigerian 419). Out-of-sample generalization depends on
                    whether the target mailbox matches English mail and header conventions seen in
                    evaluation.
                  </li>
                )}
                <li>
                  Sender history updates only from known-good uploads and LOW-risk results. MEDIUM
                  and HIGH messages never train the behavioural profile.
                </li>
                <li>
                  Inline forwarding drops the original SPF, DKIM, and DMARC headers, so those
                  checks are reported as missing, not failed.
                </li>
                <li>
                  Attachments are scored by metadata only and are never opened, executed, or
                  rendered.
                </li>
                <li>
                  Reasons are shown only when an evidence rule verifies the claim against the parsed
                  email. A MEDIUM/HIGH result with no verified reason uses a generic fallback.
                </li>
              </ul>
            </section>

            <section className="card" aria-labelledby="model-metrics-heading">
              <h2 id="model-metrics-heading" style={{ marginTop: 0 }}>
                Training metrics
              </h2>
              {metricEntries.length === 0 ? (
                <p className="muted">No metrics recorded for this model.</p>
              ) : (
                <table className="list small metric-table">
                  <caption>
                    Metrics recorded at training time
                    {model.split?.test
                      ? ` on ${model.split.test.toLocaleString()} held-out messages (fit ${(
                          model.split.fit ?? 0
                        ).toLocaleString()}, validation ${(model.split.validation ?? 0).toLocaleString()}, split by sender domain and campaign)`
                      : ""}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Metric</th>
                      <th scope="col">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metricEntries.map(([name, value]) => (
                      <tr key={name}>
                        <td className="mono">{name}</td>
                        <td className="mono">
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
              )}
              {!model.candidates?.length && (
                <p className="muted" style={{ fontSize: "0.9rem", marginTop: "16px" }}>
                  This artifact records a single model: it was trained before the candidate comparison was
                  written into the artifact. Training fits five candidates (logistic_regression,
                  random_forest, extra_trees, hist_gradient_boosting, xgboost) and the next training run
                  records each one's calibrated figures here.
                </p>
              )}
              {model.out_of_sample && !model.data_source.startsWith("synthetic") && (
                <>
                  <table className="list small metric-table" style={{ marginTop: "16px" }}>
                    <caption>
                      Measured out of sample, at {model.out_of_sample.threshold ?? "the classifier threshold"}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Metric</th>
                        <th scope="col">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="mono">fpr</td>
                        <td className="mono">{fmt(model.out_of_sample.fpr)}</td>
                      </tr>
                      <tr>
                        <td className="mono">recall</td>
                        <td className="mono">{fmt(model.out_of_sample.recall)}</td>
                      </tr>
                      <tr>
                        <td className="mono">f1 (both sets pooled)</td>
                        <td className="mono">{fmt(model.out_of_sample.f1_pooled)}</td>
                      </tr>
                      <tr>
                        <td className="mono">roc_auc</td>
                        <td className="mono">{fmt(model.out_of_sample.roc_auc)}</td>
                      </tr>
                      <tr>
                        <td className="mono">pr_auc</td>
                        <td className="mono">{fmt(model.out_of_sample.pr_auc)}</td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="muted" style={{ fontSize: "0.9rem" }}>
                    Measured on {model.out_of_sample.measured_on}. At the{" "}
                    {model.out_of_sample.band_boundary?.threshold ?? "band"} band boundary it is recall{" "}
                    {fmt(model.out_of_sample.band_boundary?.recall)} at a{" "}
                    {fmt(model.out_of_sample.band_boundary?.fpr)} false-positive rate. Source:{" "}
                    {model.out_of_sample.source}. Compare the two tables: the same model loses its accuracy
                    when the mail is not from the corpora it was trained on.
                  </p>
                </>
              )}
              <p className="muted" style={{ fontSize: "0.9rem", marginTop: "16px" }}>
                {model.data_source.startsWith("synthetic")
                  ? "Do not claim model quality from a synthetic demo model. Real-corpus evaluation is reported separately and is not shown as a product guarantee."
                  : "The first table is the training run's own test split, which is drawn from the training corpora; the second is the same model on mail outside them. Every candidate model's figures sit below, and promotion gates are recorded in docs/22."}
              </p>
            </section>
          </div>

          {model.candidates && model.candidates.length > 0 && (
            <section className="card" style={{ marginTop: "24px" }} aria-labelledby="candidates-heading">
              <h2 id="candidates-heading" style={{ marginTop: 0 }}>
                Multi-model comparison (70/10/20 group split)
              </h2>
              <p className="muted" style={{ fontSize: "0.9rem" }}>
                Every candidate shares the same fit, validation, and test partitions, and each is isotonic-calibrated
                on validation. Selection picks the highest validation macro F1 under the false-positive ceiling;
                deployment serves only the active model (<code className="mono">{model.algorithm}</code>) so SHAP
                explanations stay single-path and fast.
              </p>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Multi-model candidate comparison">
                <table className="list small metric-table">
                  <caption>
                    All fitted candidates and evaluation-only ensemble aggregate on the test split
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Candidate</th>
                      <th scope="col">Accuracy</th>
                      <th scope="col">Precision</th>
                      <th scope="col">Recall</th>
                      <th scope="col">F1 phish</th>
                      <th scope="col">F1 macro</th>
                      <th scope="col">FPR</th>
                      <th scope="col">ROC-AUC</th>
                      <th scope="col">PR-AUC</th>
                      <th scope="col">Brier</th>
                    </tr>
                  </thead>
                  <tbody>
                    {model.candidates.map((c) => (
                      <tr key={c.name} className={c.selected ? "is-selected-row" : undefined}>
                        <td>
                          <div className="mono">
                            {c.name}
                            {c.selected ? " (active)" : ""}
                          </div>
                          <div className="muted" style={{ fontSize: "0.8rem" }}>
                            {Object.entries(c.params ?? {})
                              .map(([k, v]) => `${k}=${v}`)
                              .join(", ")}
                          </div>
                        </td>
                        <td className="mono">{fmt(c.test?.accuracy)}</td>
                        <td className="mono">{fmt(c.test?.precision)}</td>
                        <td className="mono">{fmt(c.test?.recall)}</td>
                        <td className="mono">{fmt(c.test?.f1_phish)}</td>
                        <td className="mono">{fmt(c.test?.f1_macro)}</td>
                        <td className="mono">{fmt(c.test?.fpr)}</td>
                        <td className="mono">{fmt(c.test?.roc_auc)}</td>
                        <td className="mono">{fmt(c.test?.pr_auc)}</td>
                        <td className="mono">{fmt(c.test?.brier)}</td>
                      </tr>
                    ))}
                    {model.ensemble?.test && (
                      <tr>
                        <td>
                          <div className="mono">Ensemble aggregate (eval only)</div>
                          <div className="muted" style={{ fontSize: "0.8rem" }}>
                            {model.ensemble.aggregation ?? "mean of calibrated probabilities"}
                          </div>
                        </td>
                        <td className="mono">{fmt(model.ensemble.test.accuracy)}</td>
                        <td className="mono">{fmt(model.ensemble.test.precision)}</td>
                        <td className="mono">{fmt(model.ensemble.test.recall)}</td>
                        <td className="mono">{fmt(model.ensemble.test.f1_phish)}</td>
                        <td className="mono">{fmt(model.ensemble.test.f1_macro)}</td>
                        <td className="mono">{fmt(model.ensemble.test.fpr)}</td>
                        <td className="mono">{fmt(model.ensemble.test.roc_auc)}</td>
                        <td className="mono">{fmt(model.ensemble.test.pr_auc)}</td>
                        <td className="mono">{fmt(model.ensemble.test.brier)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {model.ensemble?.paired_vs_selected && (
                <p className="muted" style={{ fontSize: "0.9rem", marginTop: "12px" }}>
                  Exact McNemar test (ensemble aggregate vs <code className="mono">{model.algorithm}</code>):{" "}
                  {model.ensemble.paired_vs_selected.a_right_only ?? 0} aggregate-only vs{" "}
                  {model.ensemble.paired_vs_selected.b_right_only ?? 0} single-model-only correct predictions (
                  <code className="mono">
                    p = {fmt(model.ensemble.paired_vs_selected.p_value)}
                  </code>
                  ).
                </p>
              )}
            </section>
          )}

          <p className="muted" style={{ marginTop: "24px", fontSize: "0.9rem" }}>
            Feature contract: training and serving use the same 65-feature vector in the same order.
            The model registry rejects artifacts whose feature names do not match the serving code.
          </p>
        </>
      )}
    </>
  );
}
