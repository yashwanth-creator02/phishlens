import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckIcon, CopyIcon, MailIcon, RefreshCwIcon } from "lucide-react";
import { api } from "@/api/client";
import { useForwardingAlias } from "@/hooks/useForwardingAlias";
import type { AnalysisSummary } from "@/types";
import RiskBadge from "@/components/RiskBadge";
import UploadBox from "@/components/UploadBox";
import { AnalysesAreaChart } from "@/components/dashboard/AnalysesAreaChart";
import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { HighRiskRateChart } from "@/components/dashboard/HighRiskRateChart";
import { QuickActions } from "@/components/dashboard/QuickActions";
import { RiskMixChart } from "@/components/dashboard/RiskMixChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const SCOPE_LABEL: Record<string, string> = {
  direct: "Uploaded directly",
  forward_attachment: "Forwarded as attachment",
  forward_inline: "Forwarded inline",
};

const RECENT_COUNT = 5;

export default function Dashboard() {
  const nav = useNavigate();
  const aliasState = useForwardingAlias();
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [items, setItems] = useState<AnalysisSummary[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const copyAddress = () => {
    if (aliasState.status === "verified") {
      void navigator.clipboard.writeText(aliasState.address);
      setCopiedAddress(true);
      window.setTimeout(() => setCopiedAddress(false), 2000);
    }
  };

  const load = useCallback(() => {
    setRefreshing(true);
    setItems(null);
    setError(null);
    api
      .list(100, 0)
      .then((r) => {
        setItems(r.items);
        setTotal(r.total);
        setError(null);
      })
      .catch((e) => {
        setError((e as Error).message);
        setItems([]);
      })
      .finally(() => {
        setRefreshing(false);
      });
  }, []);

  useEffect(load, [load]);

  const loadedItems = items ?? [];
  const recent = loadedItems.slice(0, RECENT_COUNT);
  const isCapped = total > 100;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            Triage dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Analyse an email, check the current risk mix, and open any past result from history.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={load}
          disabled={refreshing}
          type="button"
        >
          <RefreshCwIcon className={refreshing ? "animate-spin" : undefined} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {/* Forwarding Banner */}
      <Card size="sm" aria-label="Forwarding and mail app triage">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div
              className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted/50 text-foreground"
              aria-hidden="true"
            >
              <MailIcon className="size-4" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-sm">Inbound Email Forwarding</span>
                <Badge variant="outline" className="font-mono text-[10px]">
                  RFC-822 PRESERVED
                </Badge>
              </div>
              {aliasState.status === "verified" ? (
                <p className="text-xs text-muted-foreground">
                  Forward suspicious emails as an attachment to{" "}
                  <span className="font-mono font-medium text-foreground">
                    {aliasState.address}
                  </span>
                </p>
              ) : aliasState.status === "unverified" ? (
                <p className="text-xs text-muted-foreground">
                  Forwarding alias is gated on email confirmation to protect inbox history.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Sign in with an email account to receive a personal forwarding address.
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {aliasState.status === "verified" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyAddress}
                aria-label="Copy forwarding email address"
              >
                {copiedAddress ? (
                  <>
                    <CheckIcon className="text-[var(--low)]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <CopyIcon />
                    <span>Copy address</span>
                  </>
                )}
              </Button>
            ) : aliasState.status === "unverified" ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/profile">Verify email in Profile</Link>
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <UploadBox
        id="upload-triage"
        label="Analyse new email"
        hint="Drop an .eml, message/rfc822, or .txt file here. In mail clients, choose download message."
        onFile={async (f) => {
          const a = await api.upload(f);
          nav(`/analyses/${a.id}`);
        }}
      />

      {error ? (
        <Card className="border-[color-mix(in_srgb,var(--high)_40%,transparent)]">
          <CardContent className="flex flex-col items-start gap-3">
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              Failed to load analyses: {error}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={load}
              disabled={refreshing}
              type="button"
            >
              {refreshing ? "Retrying..." : "Retry"}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <DashboardStats items={loadedItems} total={total} />
            <AnalysesAreaChart items={loadedItems} />
            <HighRiskRateChart items={loadedItems} />
            <RiskMixChart items={loadedItems} />
            <QuickActions />
          </div>

          <p className="text-xs text-muted-foreground">
            {isCapped
              ? `Metrics and charts reflect the latest 100 analyses. Total records: ${total}.`
              : `Metrics and charts cover all ${total} analyses.`}
          </p>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>Recent activity</CardTitle>
                <CardDescription>
                  Latest {RECENT_COUNT} scored messages.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to="/history">Open history</Link>
              </Button>
            </CardHeader>

            <CardContent>
              {items === null ? (
                <div className="space-y-2.5" role="status" aria-busy="true">
                  <span className="sr-only">Loading recent analyses</span>
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : recent.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-medium text-foreground">No analyses yet.</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {aliasState.status === "verified"
                      ? "Use the upload area above or forward an email to your alias to begin triage."
                      : aliasState.status === "unverified" ||
                          aliasState.status === "unconfigured"
                        ? "Confirm your email address to get a forwarding address."
                        : "Use the upload area above to begin triage."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {recent.map((a) => (
                    <Link
                      key={a.id}
                      to={`/analyses/${a.id}`}
                      className="grid grid-cols-1 items-center gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60 md:grid-cols-[135px_minmax(0,1fr)_170px_150px] md:gap-4"
                    >
                      <div>
                        <RiskBadge band={a.risk_band} score={a.risk_score} />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="truncate text-sm font-medium text-foreground"
                          title={a.subject || "(no subject)"}
                        >
                          {a.subject || "(no subject)"}
                        </div>
                        <div
                          className="truncate text-xs text-muted-foreground"
                          title={`${a.sender_name ? `${a.sender_name} ` : ""}<${a.sender_address}>`}
                        >
                          {a.sender_name ? `${a.sender_name} ` : ""}
                          <span className="font-mono">&lt;{a.sender_address}&gt;</span>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {SCOPE_LABEL[a.scope] ?? a.scope}
                      </div>
                      <div className="font-mono text-xs text-muted-foreground md:text-right">
                        {new Date(a.created_at + "Z").toLocaleString()}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
