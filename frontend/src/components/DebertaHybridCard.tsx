import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface TextEncoderMeta {
  base_model?: string;
  max_length?: number;
  oof_splits?: number | null;
}

const HYBRID_BENCHMARKS = [
  {
    split: "Grouped test (n = 9,628, p >= 0.50)",
    baseline: "F1 macro 0.975 · ROC-AUC 0.996 · FPR 0.020",
    hybrid: "F1 macro 0.987 · ROC-AUC 0.999 · FPR 0.012",
    notes: "XGBoost hybrid reaches 0.990 macro F1; ablation drops 0.990 -> 0.972 without nlp",
  },
  {
    split: "Holdout 1: mailbox-second (3,240) + Nazario 24-25 (788)",
    baseline: "Recall@band 0.732 · FPR 0.005 / 0.010 · AUC 0.973",
    hybrid: "Recall@band 0.788 · FPR 0.003 / 0.018 · AUC 0.979",
    notes: "PR-AUC 0.934 (vs 0.916); HIGH obs rate 0.990; hybrid HistGB FPR@band 0.007",
  },
  {
    split: "Holdout 2: friend_002 (2,342) + phishing_pot 24-25 (2,653)",
    baseline: "phishing_pot Recall@0.5 0.625 · FPR 0.001 / 0.004",
    hybrid: "phishing_pot Recall@0.5 0.656 (0.780@band) · FPR 0.000 / 0.003",
    notes: "ROC-AUC 0.977 · PR-AUC 0.984 · HIGH obs rate 1.000 (0 false alarms in HIGH)",
  },
] as const;

export function DebertaHybridCard({
  activeIsHybrid,
  textEncoder,
}: {
  activeIsHybrid: boolean;
  textEncoder?: TextEncoderMeta | null;
}) {
  const modelName = textEncoder?.base_model ?? "microsoft/deberta-v3-small";
  const maxLength = textEncoder?.max_length ?? 256;

  return (
    <Card aria-labelledby="deberta-hybrid-heading">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle id="deberta-hybrid-heading">
            Semantic hybrid encoder (DeBERTa-v3-small)
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Opt-in 7th <code className="font-mono">nlp</code> feature group combining{" "}
            <code className="font-mono">{modelName}</code> (141.9M parameters,{" "}
            <code className="font-mono">max_length={maxLength}</code>) with the 65
            structural features.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {activeIsHybrid ? (
            <Badge
              variant="outline"
              className="border-[color-mix(in_srgb,var(--low)_35%,transparent)] bg-[var(--low-bg)] font-mono text-[11px] text-[var(--low)]"
            >
              Active on this server
            </Badge>
          ) : (
            <>
              <Badge variant="secondary" className="font-mono text-[11px]">
                Local branch only (exp/deberta-hybrid)
              </Badge>
              <Badge
                variant="outline"
                className="border-[color-mix(in_srgb,var(--medium)_35%,transparent)] bg-[var(--medium-bg)] font-mono text-[11px] text-[var(--medium)]"
              >
                Off main (1,309.9 MB RSS &gt; 512 MB cap)
              </Badge>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Trained with a zero-leakage protocol: only the 37,985 public{" "}
          <code className="font-mono">fit</code>-split messages were scored via 3-fold{" "}
          <code className="font-mono">GroupKFold</code> out-of-fold fine-tuning on a Kaggle
          Tesla T4 GPU (<code className="font-mono">AMP fp16</code>), while 12,299
          pre-2026 local mailbox emails were scored strictly on-device so private mail
          never left the workstation. The fused classifier emits{" "}
          <code className="font-mono">nlp_phish_prob</code> and{" "}
          <code className="font-mono">nlp_score_missing</code> (neutral 0.5 fallback on
          empty text), and gates the <code className="font-mono">nlp_semantic_risk</code>{" "}
          reason rule on non-empty text with probability &gt;= 0.50.
        </p>

        <div
          className="overflow-x-auto rounded-lg border"
          tabIndex={0}
          role="region"
          aria-label="DeBERTa-v3-small hybrid benchmark comparison"
        >
          <table className="w-full border-collapse text-left text-xs">
            <caption className="caption-top border-b bg-muted/30 px-3 py-2 text-left text-xs text-muted-foreground">
              65-feature released baseline (hist_gradient_boosting-20261209-s7) vs.
              67-feature DeBERTa hybrid winner (extra_trees-corpus-20261210-s7), recorded in
              docs/26-local-deberta-hybrid-results.md
            </caption>
            <thead>
              <tr className="border-b bg-muted/50 font-mono text-muted-foreground">
                <th scope="col" className="px-3 py-2 font-medium">
                  Evaluation split
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  65-feature baseline (HistGB)
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  67-feature DeBERTa hybrid (ExtraTrees)
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Observed notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {HYBRID_BENCHMARKS.map((row) => (
                <tr key={row.split} className="hover:bg-muted/40">
                  <td className="px-3 py-2.5 font-medium text-foreground">
                    {row.split}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {row.baseline}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11px] font-medium tabular-nums text-foreground">
                    {row.hybrid}
                  </td>
                  <td className="px-3 py-2.5 text-[11px] text-muted-foreground">
                    {row.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-[11px] font-medium text-muted-foreground">
              DeBERTa forward (CPU FP32)
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums">
              38 ms / email
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              Forced float32 on CPU (23x faster than default fp16 emulation at 870 ms).
            </div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-[11px] font-medium text-muted-foreground">
              End-to-end hybrid latency
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums">
              385.2 ms median
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              657.0 ms p95 on i7-12700H (parse, 67 features, ExtraTrees, TreeSHAP).
            </div>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="text-[11px] font-medium text-muted-foreground">
              Memory &amp; privacy audit
            </div>
            <div className="mt-1 font-mono text-base font-semibold tabular-nums">
              1,309.9 MB · CLEAN
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              0 audit findings across 218 sender domains &amp; 400 subject tokens.
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
