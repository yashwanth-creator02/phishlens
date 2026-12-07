import { describe, expect, it } from "vitest";
import {
  buildDailyVolumeSeries,
  buildHighRiskTrend,
  buildRiskMix,
  formatChartAxisTick,
  formatChartTooltipDate,
} from "./analytics";
import type { AnalysisSummary } from "../types";

const makeItem = (
  id: string,
  created_at: string,
  risk_band: AnalysisSummary["risk_band"],
  risk_score = 50,
): AnalysisSummary => ({
  id,
  created_at,
  sender_address: "sender@example.com",
  sender_name: "Sender",
  subject: `Msg ${id}`,
  scope: "direct",
  risk_score,
  risk_band,
  model_version: "xgboost-test",
});

describe("analytics helpers", () => {
  const now = new Date("2026-12-07T12:00:00Z");

  it("returns zero-filled daily volume series of exact length for empty input", () => {
    const series = buildDailyVolumeSeries([], 7, now);
    expect(series).toHaveLength(7);
    expect(series[0].date).toBe("2026-12-01");
    expect(series[6].date).toBe("2026-12-07");
    expect(series.every((r) => r.total === 0)).toBe(true);
  });

  it("buckets analyses by calendar day across bands", () => {
    const items = [
      makeItem("1", "2026-12-07T09:15:00", "HIGH", 92),
      makeItem("2", "2026-12-07T10:30:00Z", "LOW", 12),
      makeItem("3", "2026-12-05T14:00:00", "MEDIUM", 54),
    ];
    const series = buildDailyVolumeSeries(items, 7, now);
    const dec05 = series.find((d) => d.date === "2026-12-05");
    const dec07 = series.find((d) => d.date === "2026-12-07");

    expect(dec05).toEqual({
      date: "2026-12-05",
      total: 1,
      high: 0,
      medium: 1,
      low: 0,
    });
    expect(dec07).toEqual({
      date: "2026-12-07",
      total: 2,
      high: 1,
      medium: 0,
      low: 1,
    });
  });

  it("computes 7-day high-risk share without NaN on zero-count days", () => {
    const items = [
      makeItem("1", "2026-12-06T09:00:00Z", "HIGH", 90),
      makeItem("2", "2026-12-06T10:00:00Z", "LOW", 10),
    ];
    const trend = buildHighRiskTrend(items, 7, now);
    expect(trend).toHaveLength(7);
    expect(trend.find((d) => d.date === "2026-12-06")?.highRatePct).toBe(50);
    expect(trend.find((d) => d.date === "2026-12-07")?.highRatePct).toBe(0);
    expect(trend.every((d) => Number.isFinite(d.highRatePct))).toBe(true);
  });

  it("builds risk mix shares and omits zero-count bands", () => {
    const items = [
      makeItem("1", "2026-12-07T09:00:00Z", "HIGH", 90),
      makeItem("2", "2026-12-07T10:00:00Z", "LOW", 10),
      makeItem("3", "2026-12-07T11:00:00Z", "LOW", 15),
    ];
    const mix = buildRiskMix(items);
    expect(mix).toHaveLength(2);
    expect(mix[0]).toMatchObject({ band: "LOW", count: 2, share: 67 });
    expect(mix[1]).toMatchObject({ band: "HIGH", count: 1, share: 33 });
    expect(buildRiskMix([])).toEqual([]);
  });

  it("formats axis ticks and tooltip labels cleanly", () => {
    expect(formatChartAxisTick("2026-12-07", 7)).toBeTruthy();
    expect(formatChartAxisTick("2026-12-07", 30)).toContain("Dec");
    expect(formatChartTooltipDate("2026-12-07")).toContain("Dec");
  });
});
