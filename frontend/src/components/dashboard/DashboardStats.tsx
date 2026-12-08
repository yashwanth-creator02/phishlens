import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Delta, DeltaIcon, DeltaValue } from "@/components/ui/delta";
import type { AnalysisSummary } from "@/types";

export function DashboardStats({
  items,
  total,
}: {
  items: readonly AnalysisSummary[];
  total: number;
}) {
  const loadedCount = items.length;
  const highCount = items.filter((i) => i.risk_band === "HIGH").length;
  const medCount = items.filter((i) => i.risk_band === "MEDIUM").length;
  const lowCount = items.filter((i) => i.risk_band === "LOW").length;

  const pct = (count: number) =>
    loadedCount > 0 ? Number(((count / loadedCount) * 100).toFixed(1)) : 0;

  const cards = [
    {
      label: "Total analyses",
      value: total.toLocaleString(),
      sharePct: total > 0 ? 100 : 0,
      hint: total > 100 ? `showing latest ${loadedCount}` : "across all records",
      tone: "neutral" as const,
    },
    {
      label: "High risk",
      value: highCount.toLocaleString(),
      sharePct: pct(highCount),
      hint: `of ${loadedCount} loaded`,
      tone: "high" as const,
    },
    {
      label: "Medium risk",
      value: medCount.toLocaleString(),
      sharePct: pct(medCount),
      hint: `of ${loadedCount} loaded`,
      tone: "medium" as const,
    },
    {
      label: "Low risk",
      value: lowCount.toLocaleString(),
      sharePct: pct(lowCount),
      hint: `of ${loadedCount} loaded`,
      tone: "low" as const,
    },
  ];

  return (
    <>
      {cards.map((stat) => (
        <Card key={stat.label} size="sm">
          <CardHeader>
            <CardTitle className="font-normal text-muted-foreground text-xs">
              {stat.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p
              className="font-semibold text-2xl tabular-nums tracking-tight"
              style={
                stat.tone === "high"
                  ? { color: "var(--high)" }
                  : stat.tone === "medium"
                    ? { color: "var(--medium)" }
                    : stat.tone === "low"
                      ? { color: "var(--low)" }
                      : undefined
              }
            >
              {stat.value}
            </p>
          </CardContent>
          <CardFooter className="gap-1.5 bg-transparent pt-2 text-xs">
            {stat.tone === "neutral" ? (
              <span className="font-mono text-muted-foreground tabular-nums">
                {loadedCount} loaded
              </span>
            ) : (
              <Delta value={stat.sharePct}>
                <DeltaIcon variant="trend" />
                <DeltaValue />
              </Delta>
            )}
            <span className="text-muted-foreground">{stat.hint}</span>
          </CardFooter>
        </Card>
      ))}
    </>
  );
}
