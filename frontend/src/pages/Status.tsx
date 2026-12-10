import { useEffect, useState } from "react";
import { api } from "@/api/client";
import { useRefresh } from "@/lib/refresh";
import type { Health, ModelInfo } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Status() {
  const { refreshKey, setRefreshing } = useRefresh();
  const [health, setHealth] = useState<Health | null>(null);
  const [model, setModel] = useState<ModelInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<string>("");

  useEffect(() => {
    let live = true;
    setRefreshing(true);
    Promise.all([api.health(), api.model()])
      .then(([h, m]) => {
        if (!live) return;
        setHealth(h);
        setModel(m);
        setError(null);
        setCheckedAt(new Date().toLocaleString());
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

  if (error) {
    return (
      <section className="space-y-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Status</h1>
        <Card className="border-[color-mix(in_srgb,var(--high)_40%,transparent)]">
          <CardContent>
            <p className="text-sm font-medium text-[var(--high)]" role="alert">
              Could not load status: {error}
            </p>
          </CardContent>
        </Card>
      </section>
    );
  }

  if (!health || !model) {
    return (
      <section className="space-y-4" aria-busy="true">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Status</h1>
        <p className="text-sm text-muted-foreground">Loading service status...</p>
        <Skeleton className="h-32 w-full" />
      </section>
    );
  }

  const healthy = health.status === "ok" && health.model_loaded;

  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Status</h1>
        <p className="text-sm text-muted-foreground">
          Live API health, model registry status, and active classifier metadata.
        </p>
      </div>

      <Card
        size="sm"
        className="border-l-4"
        style={{ borderLeftColor: healthy ? "var(--low)" : "var(--medium)" }}
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Badge
              variant="outline"
              className="font-mono text-xs"
              style={
                healthy
                  ? {
                      backgroundColor: "var(--low-bg)",
                      color: "var(--low)",
                    }
                  : {
                      backgroundColor: "var(--medium-bg)",
                      color: "var(--medium)",
                    }
              }
            >
              {healthy ? "OPERATIONAL" : "DEGRADED"}
            </Badge>
            <span className="text-sm font-semibold">
              {healthy ? "All Core Systems Healthy" : "API Running Without Active Model"}
            </span>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            Checked: {checkedAt}
          </span>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>API Service</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex min-w-0 flex-col gap-2.5 text-sm">
              <div className="flex min-w-0 items-center justify-between gap-2 border-b pb-2">
                <dt className="text-muted-foreground">State</dt>
                <dd>
                  <Badge
                    variant="outline"
                    className="font-mono text-xs"
                    style={
                      health.status === "ok"
                        ? { backgroundColor: "var(--low-bg)", color: "var(--low)" }
                        : {
                            backgroundColor: "var(--medium-bg)",
                            color: "var(--medium)",
                          }
                    }
                  >
                    {health.status.toUpperCase()}
                  </Badge>
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 border-b pb-2">
                <dt className="text-muted-foreground">Model loaded</dt>
                <dd>
                  <Badge
                    variant="outline"
                    className="font-mono text-xs"
                    style={
                      health.model_loaded
                        ? { backgroundColor: "var(--low-bg)", color: "var(--low)" }
                        : { backgroundColor: "var(--high-bg)", color: "var(--high)" }
                    }
                  >
                    {health.model_loaded ? "YES" : "NO"}
                  </Badge>
                </dd>
              </div>
              <div className="flex min-w-0 items-center justify-between gap-2 border-b pb-2">
                <dt className="text-muted-foreground">Auth mode</dt>
                <dd className="font-mono text-xs">{health.auth_mode}</dd>
              </div>
              {health.model && (
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
                  <dt className="shrink-0 text-muted-foreground">Active model</dt>
                  <dd className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">{health.model}</dd>
                </div>
              )}
              {health.detail && (
                <div className="flex min-w-0 flex-col gap-1">
                  <dt className="text-muted-foreground">Detail</dt>
                  <dd className="min-w-0 text-xs [overflow-wrap:anywhere]">{health.detail}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Classifier Model</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex min-w-0 flex-col gap-2.5 text-sm">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
                <dt className="shrink-0 text-muted-foreground">Version tag</dt>
                <dd className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">{model.version_tag}</dd>
              </div>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
                <dt className="shrink-0 text-muted-foreground">Algorithm</dt>
                <dd className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">{model.algorithm.toUpperCase()}</dd>
              </div>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
                <dt className="shrink-0 text-muted-foreground">Feature vector</dt>
                <dd className="font-mono text-xs">{model.n_features} features</dd>
              </div>
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b pb-2">
                <dt className="shrink-0 text-muted-foreground">Text encoder</dt>
                <dd className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">
                  {model.text_encoder?.base_model ??
                    (model.n_features === 67
                      ? "microsoft/deberta-v3-small"
                      : "None (65 structural features)")}
                </dd>
              </div>
              <div className="flex min-w-0 flex-col gap-1 border-b pb-2">
                <dt className="text-muted-foreground">Data source</dt>
                <dd className="min-w-0 text-xs [overflow-wrap:anywhere]">{model.data_source}</dd>
              </div>
              {model.trained_at && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-muted-foreground">Trained at</dt>
                  <dd className="font-mono text-xs">{model.trained_at}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Training metrics</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          {Object.keys(model.metrics).length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted-foreground">
              No metrics recorded for this model.
            </p>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y bg-muted/50 font-mono text-muted-foreground">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Metric
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono">
                {Object.entries(model.metrics).map(([name, value]) => (
                  <tr key={name} className="hover:bg-muted/40">
                    <th scope="row" className="px-4 py-2 font-normal text-muted-foreground">
                      {name}
                    </th>
                    <td className="px-4 py-2 tabular-nums">
                      {typeof value === "number" ? value.toFixed(4) : String(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
