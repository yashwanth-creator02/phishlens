import { useMemo } from "react";
import { Link } from "react-router-dom";
import { CartesianGrid, Line, LineChart, XAxis } from "recharts";
import { ArrowRightIcon } from "lucide-react";
import { buildHighRiskTrend } from "@/lib/analytics";
import type { AnalysisSummary } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Delta, DeltaIcon, DeltaValue } from "@/components/ui/delta";

const chartConfig = {
  highRatePct: {
    label: "High risk %",
    color: "var(--high)",
  },
} satisfies ChartConfig;

export function HighRiskRateChart({ items }: { items: readonly AnalysisSummary[] }) {
  const daily = useMemo(() => buildHighRiskTrend(items, 7), [items]);
  const highCount = items.filter((i) => i.risk_band === "HIGH").length;
  const overallPct =
    items.length > 0 ? ((highCount / items.length) * 100).toFixed(1) : "0.0";

  const first = daily[0]?.highRatePct ?? 0;
  const last = daily[daily.length - 1]?.highRatePct ?? first;
  const trendDelta = last - first;

  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle>High-risk rate</CardTitle>
          <CardDescription>Last 7 days</CardDescription>
        </div>
        <div className="space-y-1 sm:text-right">
          <CardTitle className="tabular-nums">{overallPct}%</CardTitle>
          <CardDescription>of loaded analyses</CardDescription>
        </div>
      </CardHeader>

      <CardContent className="mt-auto">
        {items.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            No triage rate data yet.
          </div>
        ) : (
          <ChartContainer className="aspect-auto h-56 w-full" config={chartConfig}>
            <LineChart
              accessibilityLayer
              data={daily}
              margin={{ left: 12, right: 12, top: 12, bottom: 0 }}
            >
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis
                axisLine={false}
                dataKey="day"
                interval={0}
                minTickGap={8}
                tickLine={false}
                tickMargin={8}
              />
              <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
              <Line
                dataKey="highRatePct"
                dot={false}
                stroke="var(--color-highRatePct)"
                strokeWidth={2.5}
                type="monotone"
              />
            </LineChart>
          </ChartContainer>
        )}
      </CardContent>

      <CardFooter>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <Delta value={trendDelta}>
            <DeltaIcon />
            <DeltaValue />
          </Delta>
          <span>change over 7 days</span>
        </div>
        <Button asChild className="text-muted-foreground" size="xs" variant="ghost">
          <Link to="/history?band=HIGH">
            High-risk queue
            <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
