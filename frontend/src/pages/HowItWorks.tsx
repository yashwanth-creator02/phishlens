import { InfoIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STEPS = [
  {
    num: "01",
    title: "Parsing & Ingestion",
    body: "The backend parses the email whether it is uploaded directly, forwarded inline, or forwarded as a message/rfc822 attachment. Inline forwarding loses the original SPF, DKIM, and DMARC headers, so they are stored as missing, not failed. Attachments keep metadata only and are never opened or executed.",
  },
  {
    num: "02",
    title: "65-Feature Vector Extraction (+ Opt-In DeBERTa NLP)",
    body: "A single 65-feature vector is computed across six core groups, with an optional 7th NLP group (2 signals from fine-tuned microsoft/deberta-v3-small) in local 67-feature hybrid mode. Training and serving share the identical feature names and order; the model registry strictly rejects mismatched artifacts.",
  },
  {
    num: "03",
    title: "Model Scoring & Calibration",
    body: "Training benchmarks five calibrated classifiers (logistic regression, random forest, extra trees, histogram gradient boosting, and XGBoost) on a 70/10/20 group split, then deploys the strongest single model. Probability calibration (sigmoid / isotonic) maps raw scores into a 0-100 risk score.",
  },
  {
    num: "04",
    title: "SHAP Attribution Engine",
    body: "TreeExplainer computes Shapley Additive Explanations: positive contributions push toward phishing, negative push toward legitimate. The incident report ranks top contributions by absolute magnitude.",
  },
  {
    num: "05",
    title: "Ground-Truth Evidence Verification",
    body: "Plain-language reasons are generated from the largest positive contributions, but a reason is shown only if its evidence rule verifies against the parsed email. If a MEDIUM or HIGH result has no verified reason, the UI shows a generic fallback instead of an invented claim.",
  },
  {
    num: "06",
    title: "Calibrated Three-Tier Triage Bands",
    body: "Score 0-100 maps to LOW, MEDIUM, or HIGH using calibrated operating thresholds (LOW up to 17, HIGH from 76). The band and guidance text are stored with the analysis for auditability. Sender history baseline updates only when the result is LOW.",
  },
] as const;

const GROUPS = [
  {
    title: "1. Header",
    body: "Sender, reply-to, and authentication results (SPF, DKIM, DMARC).",
  },
  {
    title: "2. URL",
    body: "Link counts, display-text mismatches, and host patterns.",
  },
  {
    title: "3. Text",
    body: "Word counts, urgency language, and credential-request wording.",
  },
  {
    title: "4. Action",
    body: "Requested actions: click, reply, call, open, or pay.",
  },
  {
    title: "5. Attachment",
    body: "Attachment count, types, and metadata only. Never opened or rendered.",
  },
  {
    title: "6. Behavioral",
    body: "Sender history: how often this sender was seen before and how the message deviates.",
  },
  {
    title: "7. Text model (NLP, opt-in local)",
    body: "Out-of-fold microsoft/deberta-v3-small probability and missing-text flag fused in the local 67-feature hybrid experiment.",
  },
] as const;

export default function HowItWorksPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          How it works
        </h1>
        <p className="text-sm text-muted-foreground">
          From a forwarded email to an evidence-verified risk band, in six steps.
        </p>
      </div>

      <ol className="grid gap-3">
        {STEPS.map((step) => (
          <li key={step.num}>
            <Card size="sm">
              <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <Badge
                  variant="outline"
                  className="size-9 shrink-0 justify-center rounded-lg font-mono text-sm font-semibold"
                  aria-hidden="true"
                >
                  {step.num}
                </Badge>
                <div className="space-y-1">
                  <h2 className="font-heading text-sm font-semibold">{step.title}</h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Feature groups (6 core + opt-in NLP)
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {GROUPS.map((g) => (
            <Card key={g.title} size="sm">
              <CardHeader>
                <CardTitle className="text-sm">{g.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {g.body}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Card
        size="sm"
        className="border-l-4 border-l-[var(--medium)] bg-[var(--medium-bg)]"
      >
        <CardContent className="flex items-start gap-2.5 text-sm">
          <InfoIcon className="mt-0.5 size-4 shrink-0 text-[var(--medium)]" aria-hidden="true" />
          <div>
            <strong>Why evidence verification?</strong> A large SHAP value says the model
            used a feature; it does not prove the claim is true of this email. Every
            specific reason must pass a check against the parsed headers, links, text,
            or attachments before it is shown.
          </div>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Metrics and corpus limitations for the active classifier are published on the
        Model card. If a deployment falls back to the synthetic demo model, its numbers
        verify pipeline wiring only and are not evidence of real-world phishing
        detection.
      </p>
    </div>
  );
}
