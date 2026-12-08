import { useMemo } from "react";
import { LabelList, Pie, PieChart } from "recharts";
import { buildRiskMix } from "@/lib/analytics";
import type { AnalysisSummary } from "@/types";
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
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";

export function RiskMixChart({ items }: { items: readonly AnalysisSummary[] }) {
  const { chartConfig, pieData } = useMemo(() => {
    const slices = buildRiskMix(items);
    const config: ChartConfig = {
      share: { label: "Share" },
    };
    const rows = slices.map((slice) => {
      const key = slice.band.toLowerCase();
      config[key] = {
        label: slice.label,
        color: slice.color,
      };
      return {
        key,
        band: slice.band,
        share: slice.share,
        fill: `var(--color-${key})`,
      };
    });
    return { chartConfig: config, pieData: rows };
  }, [items]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Risk band mix</CardTitle>
        <CardDescription>Share of {items.length} loaded cases.</CardDescription>
      </CardHeader>
      <CardContent className="my-auto p-0">
        {pieData.length === 0 ? (
          <div className="mx-4 my-6 flex h-52 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            No risk band breakdown yet.
          </div>
        ) : (
          <ChartContainer className="aspect-auto h-64 w-full" config={chartConfig}>
            <PieChart accessibilityLayer>
              <Pie
                cornerRadius={4}
                data={pieData}
                dataKey="share"
                innerRadius={48}
                nameKey="key"
                outerRadius="86%"
                stroke="var(--card)"
                strokeWidth={4}
              >
                <LabelList
                  className="fill-background font-medium text-xs"
                  dataKey="share"
                  fill="currentColor"
                  fontWeight={500}
                  formatter={(label) => {
                    const n = Number(label);
                    return Number.isFinite(n) && n >= 8 ? `${n}%` : "";
                  }}
                  position="inside"
                  stroke="none"
                />
              </Pie>
              <ChartLegend
                content={
                  <ChartLegendContent
                    className="flex flex-wrap gap-3 pt-2"
                    nameKey="key"
                  />
                }
              />
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
      <CardFooter className="bg-transparent py-2.5 text-[11px] text-muted-foreground">
        HIGH is very likely phishing; LOW is not a safety guarantee.
      </CardFooter>
    </Card>
  );
}
