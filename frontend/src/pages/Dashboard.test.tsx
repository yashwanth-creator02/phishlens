import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { SessionProvider } from "../auth";
import Dashboard from "./Dashboard";
import { api } from "../api/client";
import type { AnalysisSummary } from "../types";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      list: vi.fn(),
      alias: vi.fn().mockResolvedValue({ address: "u-demo@phishlens.test", token: "demo" }),
    },
  };
});

function renderDashboard() {
  return render(
    <MemoryRouter>
      <SessionProvider>
        <Dashboard />
      </SessionProvider>
    </MemoryRouter>,
  );
}

const sampleItems: AnalysisSummary[] = [
  {
    id: "a1",
    created_at: new Date().toISOString().replace("Z", ""),
    sender_address: "alerts@paypal-verify.example",
    sender_name: "PayPal Support",
    subject: "Urgent: confirm your account",
    scope: "direct",
    risk_score: 92,
    risk_band: "HIGH",
    model_version: "xgboost-test",
  },
  {
    id: "a2",
    created_at: new Date().toISOString().replace("Z", ""),
    sender_address: "news@bank.example",
    sender_name: "Bank Digest",
    subject: "Monthly statement ready",
    scope: "forward_attachment",
    risk_score: 12,
    risk_band: "LOW",
    model_version: "xgboost-test",
  },
];

describe("Dashboard", () => {
  it("renders KPI cards, charts, quick actions, and recent analyses", async () => {
    vi.mocked(api.list).mockResolvedValueOnce({ items: sampleItems, total: 2 });
    renderDashboard();

    expect(screen.getByRole("heading", { level: 1, name: /Triage dashboard/i })).toBeInTheDocument();
    expect(await screen.findByText("Urgent: confirm your account")).toBeInTheDocument();
    expect(screen.getByText("Monthly statement ready")).toBeInTheDocument();

    expect(screen.getByText("Total analyses")).toBeInTheDocument();
    expect(screen.getByText("High risk")).toBeInTheDocument();
    expect(screen.getByText("Medium risk")).toBeInTheDocument();
    expect(screen.getByText("Low risk")).toBeInTheDocument();

    expect(screen.getByText("Analyses volume")).toBeInTheDocument();
    expect(screen.getByText("High-risk rate")).toBeInTheDocument();
    expect(screen.getByText("Risk band mix")).toBeInTheDocument();
    expect(screen.getByText("Quick actions")).toBeInTheDocument();
  });

  it("renders honest empty states when no analyses exist", async () => {
    vi.mocked(api.list).mockResolvedValueOnce({ items: [], total: 0 });
    renderDashboard();

    expect(await screen.findByText(/No analyses yet/i)).toBeInTheDocument();
  });

  it("renders error alert with retry when list request fails", async () => {
    vi.mocked(api.list)
      .mockRejectedValueOnce(new Error("API offline"))
      .mockResolvedValueOnce({ items: sampleItems, total: 2 });

    renderDashboard();

    expect(await screen.findByRole("alert")).toHaveTextContent(/API offline/);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByText("Urgent: confirm your account")).toBeInTheDocument();
  });
});
