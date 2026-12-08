import { cn } from "@/lib/utils";
import type { Band } from "../types";

const BAND_STYLES: Record<Band, string> = {
  LOW: "bg-[var(--low-bg)] text-[var(--low)] border-[color-mix(in_srgb,var(--low)_30%,transparent)]",
  MEDIUM:
    "bg-[var(--medium-bg)] text-[var(--medium)] border-[color-mix(in_srgb,var(--medium)_30%,transparent)]",
  HIGH: "bg-[var(--high-bg)] text-[var(--high)] border-[color-mix(in_srgb,var(--high)_30%,transparent)]",
};

export default function RiskBadge({ band, score }: { band: Band; score?: number }) {
  return (
    <span
      className={cn(
        "badge inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold whitespace-nowrap tabular-nums",
        band.toLowerCase(),
        BAND_STYLES[band],
      )}
    >
      {band}
      {score !== undefined ? ` · ${score}%` : ""}
    </span>
  );
}
