import type { FeatureRow } from "@/types";
import { Card, CardContent } from "@/components/ui/card";

export function sortContributions<T extends { contribution: number }>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
  );
}

export default function FeatureTable({
  rows,
  caption = "Top feature contributions by absolute SHAP value",
}: {
  rows: FeatureRow[];
  caption?: string;
}) {
  const visible = sortContributions(rows)
    .filter((f) => Math.abs(f.contribution) > 1e-6)
    .slice(0, 20);

  if (visible.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No feature contributions above the display threshold.
      </p>
    );
  }

  return (
    <Card>
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="caption-top px-4 py-3 text-left text-xs text-muted-foreground">
            {caption}
          </caption>
          <thead>
            <tr className="border-y bg-muted/50 font-mono text-xs text-muted-foreground">
              <th scope="col" className="px-4 py-2.5 font-medium">
                Feature
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Group
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Value
              </th>
              <th scope="col" className="px-4 py-2.5 font-medium">
                Contribution (SHAP)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map((f) => (
              <tr key={f.name} className="transition-colors hover:bg-muted/40">
                <td className="px-4 py-2">
                  <code className="font-mono text-xs">{f.name}</code>
                </td>
                <td className="px-4 py-2 text-xs text-muted-foreground">
                  {f.group}
                </td>
                <td className="px-4 py-2 font-mono text-xs tabular-nums">
                  {f.value.toFixed(2)}
                </td>
                <td
                  className="px-4 py-2 font-mono text-xs font-semibold tabular-nums"
                  style={{
                    color: f.contribution > 0 ? "var(--high)" : "var(--low)",
                  }}
                >
                  {f.contribution > 0 ? "+" : ""}
                  {f.contribution.toFixed(3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
