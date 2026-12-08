import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import History from "./History";
import { api } from "../api/client";
import type { AnalysisSummary } from "../types";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      list: vi.fn(),
    },
  };
});

const rows: AnalysisSummary[] = [
  {
    id: "h1",
    created_at: "2026-12-07T10:00:00",
    sender_address: "alerts@evil.example",
    sender_name: "Evil",
    subject: "Reset password immediately",
    scope: "direct",
    risk_score: 91,
    risk_band: "HIGH",
    model_version: "xgboost-test",
  },
  {
    id: "h2",
    created_at: "2026-12-07T09:00:00",
    sender_address: "news@trusted.example",
    sender_name: "Trusted",
    subject: "Weekly digest",
    scope: "direct",
    risk_score: 12,
    risk_band: "LOW",
    model_version: "xgboost-test",
  },
];

describe("History", () => {
  it("initializes band filter from URL query parameter and supports clearing", async () => {
    vi.mocked(api.list).mockResolvedValueOnce({ items: rows, total: 2 });
    render(
      <MemoryRouter initialEntries={["/history?band=HIGH"]}>
        <History />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1, name: /^History$/i })).toBeInTheDocument();
    expect(await screen.findByText("Reset password immediately")).toBeInTheDocument();
    expect(screen.queryByText("Weekly digest")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^High \(1\)$/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(screen.getByText("Weekly digest")).toBeInTheDocument();
  });
});
