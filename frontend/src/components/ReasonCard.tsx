import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { Reason } from "@/types";

const GROUP_LABEL: Record<string, string> = {
  header: "Sender / headers",
  url: "Links",
  text: "Wording",
  action: "Requested action",
  attachment: "Attachments",
  behaviour: "Sender history",
  nlp: "Text model",
  model: "Overall pattern",
};

export function groupLabel(group: string) {
  return GROUP_LABEL[group] ?? group;
}

export default function ReasonCard({
  reason,
  index,
}: {
  reason: Reason;
  index: number;
}) {
  const rank = reason.rank ?? index + 1;
  return (
    <Card size="sm" aria-label={`Verified reason ${rank}`}>
      <CardContent className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono font-semibold" aria-hidden="true">
            {rank}.
          </Badge>
          <Badge variant="secondary" className="font-mono text-[11px]">
            {groupLabel(reason.group)}
          </Badge>
          <Badge
            variant="outline"
            className="border-[color-mix(in_srgb,var(--low)_30%,transparent)] bg-[var(--low-bg)] font-mono text-[10px] text-[var(--low)] uppercase"
          >
            Verified
          </Badge>
          <span className="text-sm font-medium text-foreground">
            {reason.sentence}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Evidence rule <code className="font-mono">{reason.rule_key}</code> checked
          against the parsed email
          {reason.contribution !== 0
            ? ` · contribution ${reason.contribution >= 0 ? "+" : ""}${reason.contribution.toFixed(3)}`
            : ""}
        </p>
      </CardContent>
    </Card>
  );
}
