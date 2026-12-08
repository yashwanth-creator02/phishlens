import { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
import { ArrowRightIcon } from "lucide-react";
import {
  buildDailyVolumeSeries,
  formatChartAxisTick,
  formatChartTooltipDate,
  type DailyVolumePoint,
  type PeriodDays,
} from "@/lib/analytics";
import type { AnalysisSummary } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const xAxisIntervalByPeriod: Record<PeriodDays, number> = {
  7: 0,
  14: 1,
  30: 3,
  60: 6,
  90: 9,
};

const chartConfig = {
  total: {
    label: "Analyses",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

export function AnalysesAreaChart({ items }: { items: readonly AnalysisSummary[] }) {
  const chartUid = useId().replace(/:/g, "");
  const gradientId = `analyses-area-grad-${chartUid}`;
  const [periodDays, setPeriodDays] = useState<PeriodDays>(30);

  const chartRows = useMemo(
    () => buildDailyVolumeSeries(items, periodDays),
    [items, periodDays],
  );

  const windowTotal = useMemo(
    () => chartRows.reduce((sum, row) => sum + row.total, 0),
    [chartRows],
  );

  const xAxisMinTickGap =
    periodDays <= 7 ? undefined : Math.max(8, Math.min(48, Math.floor(periodDays / 2)));

  return (
    <Card className="md:col-span-2 lg:col-span-4">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Analyses volume</CardTitle>
        <Select
          onValueChange={(v) => setPeriodDays(Number(v) as PeriodDays)}
          value={String(periodDays)}
        >
          <SelectTrigger
            aria-label="Analyses time range"
            className="w-full min-w-36 sm:w-fit"
            size="sm"
          >
            <SelectValue placeholder="Range" />
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="14">Last 14 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="60">Last 60 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>

      <CardContent>
        {items.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            Upload or forward an email to plot daily triage volume.
          </div>
        ) : (
          <ChartContainer className="aspect-auto h-60 w-full p-0" config={chartConfig}>
            <AreaChart
              accessibilityLayer
              data={[...chartRows]}
              margin={{ left: 20, right: 8, top: 8, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-total)" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="var(--color-total)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid horizontal={false} strokeDasharray="2 2" />
              <XAxis
                axisLine={false}
                dataKey="date"
                interval={xAxisIntervalByPeriod[periodDays]}
                minTickGap={xAxisMinTickGap}
                tickFormatter={(value) => formatChartAxisTick(String(value), periodDays)}
                tickLine={false}
                tickMargin={8}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    className="min-w-36"
                    indicator="line"
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as DailyVolumePoint | undefined;
                      return row?.date ? formatChartTooltipDate(row.date) : "";
                    }}
                  />
                }
              />
              <Area
                dataKey="total"
                dot={false}
                fill={`url(#${gradientId})`}
                stroke="var(--color-total)"
                strokeWidth={2}
                type="monotone"
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>

      <CardFooter className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground tabular-nums">
          {windowTotal} {windowTotal === 1 ? "analysis" : "analyses"} in the last {periodDays}{" "}
          days.
        </p>
        <Button asChild className="text-muted-foreground" size="xs" variant="ghost">
          <Link to="/history">
            View history
            <ArrowRightIcon aria-hidden="true" data-icon="inline-end" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
