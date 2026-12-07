import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeftIcon, CheckIcon, CopyIcon, InfoIcon, Trash2Icon } from "lucide-react";
import { api } from "@/api/client";
import BandBar from "@/components/BandBar";
import EvidencePanel from "@/components/EvidencePanel";
import FeatureTable from "@/components/FeatureTable";
import ReasonCard from "@/components/ReasonCard";
import RiskBadge from "@/components/RiskBadge";
import type { AnalysisDetail, FeatureRow } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

const SCOPE_LABEL: Record<string, string> = {
  direct: "Uploaded directly",
  forward_attachment: "Forwarded as attachment",
  forward_inline: "Forwarded inline",
};

function buildSummary(a: AnalysisDetail) {
  const lines = [
    `PhishLens analysis: ${a.subject || "(no subject)"}`,
    `Risk: ${a.risk_band} (${a.risk_score}/100)`,
    `From: ${a.sender_name ? `${a.sender_name} ` : ""}<${a.sender_address}>`,
    `Model: ${a.model_version}`,
    `Guidance: ${a.guidance}`,
    "",
    "Verified reasons:",
    ...(a.reasons.length === 0
      ? ["- No individual warning signs were triggered by evidence rules."]
      : a.reasons.map((r) => `- ${r.sentence}`)),
    "",
    `Links: ${a.links.length} · Attachments: ${a.attachments.length} · History: ${a.history_message_count} trusted message(s)`,
  ];
  return lines.join("\n");
}

export default function AnalysisDetailPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const [a, setA] = useState<AnalysisDetail | null>(null);
  const [features, setFeatures] = useState<FeatureRow[] | null>(null);
  const [featureError, setFeatureError] = useState<string | null>(null);
  const [loadingFeatures, setLoadingFeatures] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    api.get(id).then(setA).catch((e) => setError((e as Error).message));
  }, [id]);

  if (error) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/">
            <ArrowLeftIcon />
            Back to dashboard
          </Link>
        </Button>
        <Card className="border-[color-mix(in_srgb,var(--high)_40%,transparent)]">
          <CardContent className="space-y-3">
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              Failed to load analysis: {error}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
              type="button"
            >
              Retry loading
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!a) {
    return (
      <div className="space-y-4" role="status" aria-busy="true">
        <span className="sr-only">Loading analysis report...</span>
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  const title =
    a.risk_band === "LOW"
      ? "Minor signals noticed"
      : "Why this message looks suspicious";
  const scopeLabel = SCOPE_LABEL[a.scope] ?? a.scope.replace("_", " ");
  const headerEntries = Object.entries(a.headers);

  const copySummary = async () => {
    await navigator.clipboard.writeText(buildSummary(a));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const doDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.remove(a.id);
      setConfirmDelete(false);
      nav("/");
    } catch (e) {
      setDeleteError((e as Error).message);
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link to="/">
            <ArrowLeftIcon />
            Back to dashboard
          </Link>
        </Button>
      </div>

      <Card
        className="border-l-4"
        style={{
          borderLeftColor:
            a.risk_band === "HIGH"
              ? "var(--high)"
              : a.risk_band === "MEDIUM"
                ? "var(--medium)"
                : "var(--low)",
        }}
      >
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="font-heading text-xl font-semibold tracking-tight break-words">
              {a.subject || "(no subject)"}
            </h1>
            <p className="text-xs text-muted-foreground">
              From:{" "}
              <strong className="font-medium text-foreground">
                {a.sender_name ? `${a.sender_name} ` : ""}
              </strong>
              <span className="font-mono">&lt;{a.sender_address}&gt;</span>
            </p>
          </div>
          <RiskBadge band={a.risk_band} score={a.risk_score} />
        </CardHeader>

        <CardContent className="space-y-4">
          <BandBar score={a.risk_score} band={a.risk_band} />
          <p className="text-sm font-medium text-foreground">{a.guidance}</p>
          {a.risk_band === "HIGH" && (
            <p className="text-xs text-muted-foreground">
              HIGH indicates very likely phishing. Scores above 70 saturate on strong signals and should be read as a tier rather than a fine-grained rank.
            </p>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
            <span>
              Scope: {scopeLabel}
              {a.forwarded_by ? ` by ${a.forwarded_by}` : ""}
            </span>
            <span>
              Model: <code className="font-mono">{a.model_version}</code>
            </span>
            <span>
              Timestamp: {new Date(a.created_at + "Z").toLocaleString()}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void copySummary()}
              type="button"
            >
              {copied ? <CheckIcon className="text-[var(--low)]" /> : <CopyIcon />}
              {copied ? "Summary copied" : "Copy summary"}
            </Button>
            <span className="text-xs text-muted-foreground" role="status">
              {copied ? "Copied to clipboard." : ""}
            </span>
          </div>
        </CardContent>
      </Card>

      <section className="space-y-3">
        <div>
          <h2 className="font-heading text-lg font-semibold tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground">
            Each reason below was checked against evidence in this email. Only verified reasons are shown.
          </p>
        </div>

        {a.reasons.length === 0 ? (
          <Card size="sm">
            <CardContent>
              <p className="text-sm text-muted-foreground">
                No individual warning signs were triggered by evidence rules.
              </p>
            </CardContent>
          </Card>
        ) : (
          <ol className="space-y-2.5">
            {a.reasons.map((r, i) => (
              <li key={r.rule_key}>
                <ReasonCard reason={r} index={i} />
              </li>
            ))}
          </ol>
        )}

        {a.scope === "forward_inline" && (
          <Card
            size="sm"
            className="border-l-4 border-l-[var(--medium)] bg-[var(--medium-bg)]"
          >
            <CardContent className="flex items-start gap-2.5 text-sm">
              <InfoIcon className="mt-0.5 size-4 shrink-0 text-[var(--medium)]" aria-hidden="true" />
              <span>
                This email was forwarded inline, so original SPF, DKIM, and DMARC
                authentication headers are not available. Forwarding as an attachment
                provides a more reliable verification result.
              </span>
            </CardContent>
          </Card>
        )}

        <p className="text-xs text-muted-foreground">
          Sender history:{" "}
          {a.history_message_count === 0
            ? "no earlier trusted messages recorded from this sender."
            : `${a.history_message_count} earlier trusted message(s) on file.`}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Evidence summary
        </h2>
        <EvidencePanel analysis={a} />
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Model decision process
        </h2>
        {featureError && (
          <p className="text-sm font-medium text-[var(--high)]" role="alert">
            {featureError}
          </p>
        )}
        {features === null ? (
          <Button
            variant="outline"
            size="sm"
            disabled={loadingFeatures}
            onClick={() => {
              setFeatureError(null);
              setLoadingFeatures(true);
              api
                .features(id)
                .then(setFeatures)
                .catch((e) => setFeatureError((e as Error).message))
                .finally(() => setLoadingFeatures(false));
            }}
            type="button"
          >
            {loadingFeatures
              ? "Loading features..."
              : "Load feature contributions (SHAP)"}
          </Button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Positive values push toward phishing, negative values push away. Showing the 20 largest absolute contributions.
            </p>
            <FeatureTable rows={features} />
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold tracking-tight">
          Raw headers
        </h2>
        {headerEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">No raw headers recorded.</p>
        ) : (
          <Card>
            <CardContent
              className="overflow-x-auto p-0"
              tabIndex={0}
              role="region"
              aria-label="Raw email headers"
            >
              <table className="w-full border-collapse text-left text-sm">
                <caption className="caption-top px-4 py-3 text-left text-xs text-muted-foreground">
                  Headers stored from the parsed email, exactly as received
                </caption>
                <thead>
                  <tr className="border-y bg-muted/50 font-mono text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Header
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {headerEntries.map(([k, v]) => (
                    <tr key={k} className="hover:bg-muted/40">
                      <td className="px-4 py-2 font-mono text-xs text-muted-foreground">
                        {k}
                      </td>
                      <td className="px-4 py-2 font-mono text-xs break-all">
                        {v}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </section>

      <Card className="border-[color-mix(in_srgb,var(--high)_30%,transparent)]">
        <CardHeader>
          <CardTitle className="text-sm">Danger zone</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            variant="destructive"
            size="sm"
            disabled={deleting}
            onClick={() => setConfirmDelete(true)}
            type="button"
          >
            <Trash2Icon />
            Delete analysis
          </Button>
          <span className="text-xs text-muted-foreground">
            Permanently removes the stored email record and triage results.
          </span>
          {deleteError && (
            <p className="w-full text-xs font-medium text-[var(--high)]" role="alert">
              Failed to delete analysis: {deleteError}
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={confirmDelete}
        onOpenChange={(open) => !deleting && setConfirmDelete(open)}
      >
        <DialogContent role="alertdialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete this analysis?</DialogTitle>
            <DialogDescription>
              This permanently removes the stored email record and triage results for
              this case. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
              type="button"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={() => void doDelete()}
              type="button"
            >
              {deleting ? "Deleting..." : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
