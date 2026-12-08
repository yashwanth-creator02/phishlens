import type { Band } from "../types";

export default function BandBar({ score, band }: { score: number; band: Band }) {
  return (
    <div
      className="relative my-4 flex h-6 overflow-hidden rounded-lg border border-border bg-muted/40"
      role="img"
      aria-label={`Risk score ${score} percent, band ${band}`}
    >
      <div className="flex-[30] bg-[var(--low-bg)] text-center font-mono text-[11px] leading-6 font-semibold text-[var(--low)]">
        LOW (0-29)
      </div>
      <div className="flex-[40] bg-[var(--medium-bg)] text-center font-mono text-[11px] leading-6 font-semibold text-[var(--medium)]">
        MEDIUM (30-69)
      </div>
      <div className="flex-[30] bg-[var(--high-bg)] text-center font-mono text-[11px] leading-6 font-semibold text-[var(--high)]">
        HIGH (70-100)
      </div>
      <div
        className="absolute -top-0.5 h-7 w-1 -translate-x-1/2 rounded-sm bg-foreground shadow-[0_0_0_2px_var(--card)] transition-[left] duration-300"
        style={{ left: `${Math.min(99, Math.max(1, score))}%` }}
      />
    </div>
  );
}
