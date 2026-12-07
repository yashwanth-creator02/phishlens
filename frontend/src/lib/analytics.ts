import type { AnalysisSummary, Band } from "@/types";

export const DASHBOARD_LOCALE = "en-US";

export type PeriodDays = 7 | 14 | 30 | 60 | 90;

export type DailyVolumePoint = {
  date: string;
  total: number;
  high: number;
  medium: number;
  low: number;
};

export type DailyRiskPoint = {
  date: string;
  day: string;
  highRatePct: number;
  total: number;
};

export type RiskMixSlice = {
  band: Band;
  label: string;
  count: number;
  share: number;
  color: string;
};

export function parseIsoCalendarDate(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00`);
}

function toLocalIsoDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseAnalysisTimestamp(raw: string): Date | null {
  if (!raw) return null;
  const normalized = /[zZ]|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatChartAxisTick(isoDate: string, periodDays: number): string {
  const date = parseIsoCalendarDate(isoDate);
  if (periodDays <= 7) {
    return date.toLocaleDateString(DASHBOARD_LOCALE, { weekday: "short" });
  }
  return date.toLocaleDateString(DASHBOARD_LOCALE, {
    day: "numeric",
    month: "short",
  });
}

export function formatChartTooltipDate(isoDate: string): string {
  const date = parseIsoCalendarDate(isoDate);
  return date.toLocaleDateString(DASHBOARD_LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function buildDailyVolumeSeries(
  items: readonly AnalysisSummary[],
  periodDays: PeriodDays,
  now: Date = new Date(),
): DailyVolumePoint[] {
  const buckets = new Map<string, DailyVolumePoint>();
  const dates: string[] = [];

  for (let i = periodDays - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = toLocalIsoDay(d);
    dates.push(key);
    buckets.set(key, { date: key, total: 0, high: 0, medium: 0, low: 0 });
  }

  for (const item of items) {
    const ts = parseAnalysisTimestamp(item.created_at);
    if (!ts) continue;
    const key = toLocalIsoDay(ts);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.total += 1;
    if (item.risk_band === "HIGH") bucket.high += 1;
    else if (item.risk_band === "MEDIUM") bucket.medium += 1;
    else bucket.low += 1;
  }

  return dates.map((key) => buckets.get(key)!);
}

export function buildHighRiskTrend(
  items: readonly AnalysisSummary[],
  days = 7,
  now: Date = new Date(),
): DailyRiskPoint[] {
  const volume = buildDailyVolumeSeries(
    items,
    (days as PeriodDays) ?? 7,
    now,
  );
  return volume.map((row) => ({
    date: row.date,
    day: parseIsoCalendarDate(row.date).toLocaleDateString(DASHBOARD_LOCALE, {
      weekday: "short",
    }),
    highRatePct: row.total > 0 ? Number(((row.high / row.total) * 100).toFixed(1)) : 0,
    total: row.total,
  }));
}

export function buildRiskMix(items: readonly AnalysisSummary[]): RiskMixSlice[] {
  if (items.length === 0) return [];
  const counts: Record<Band, number> = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  for (const item of items) {
    counts[item.risk_band] += 1;
  }
  const total = items.length;
  const order: Array<{ band: Band; label: string; color: string }> = [
    { band: "LOW", label: "Low risk", color: "var(--low)" },
    { band: "MEDIUM", label: "Medium risk", color: "var(--medium)" },
    { band: "HIGH", label: "High risk", color: "var(--high)" },
  ];
  return order
    .filter((entry) => counts[entry.band] > 0)
    .map((entry) => ({
      band: entry.band,
      label: entry.label,
      count: counts[entry.band],
      share: Math.round((counts[entry.band] / total) * 100),
      color: entry.color,
    }));
}
