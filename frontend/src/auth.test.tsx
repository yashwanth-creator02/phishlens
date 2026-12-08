import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@supabase/supabase-js";
import {
  AuthContext,
  RequireAuth,
  clearPostLoginRedirect,
  resolveLoginRedirect,
  safeRedirectPath,
  setPostLoginRedirect,
} from "./auth";

vi.mock("./supabase", () => ({
  supabase: { auth: {} },
}));

function LoginProbe() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "none";
  return <p>login:{from}</p>;
}

describe("safeRedirectPath", () => {
  it("allows internal paths with query and hash", () => {
    expect(safeRedirectPath("/analyses/123")).toBe("/analyses/123");
    expect(safeRedirectPath("/history?band=HIGH#row-1")).toBe("/history?band=HIGH#row-1");
  });

  it("rejects external, protocol-relative, backslash, control-char, and /login targets", () => {
    expect(safeRedirectPath("https://evil.com/analyses/1")).toBe("/");
    expect(safeRedirectPath("//evil.com")).toBe("/");
    expect(safeRedirectPath("/\\evil.com")).toBe("/");
    expect(safeRedirectPath("javascript:alert(1)")).toBe("/");
    expect(safeRedirectPath("/analyses/1\nLocation: https://evil.com")).toBe("/");
    expect(safeRedirectPath("/login")).toBe("/");
    expect(safeRedirectPath("/login?next=/analyses/1")).toBe("/");
    expect(safeRedirectPath(null)).toBe("/");
  });
});

describe("resolveLoginRedirect", () => {
  it("prefers sanitized state.from over ?next and defaults to /", () => {
    expect(resolveLoginRedirect({ from: "/analyses/abc" }, "?next=/history")).toBe("/analyses/abc");
    expect(resolveLoginRedirect(null, "?next=/analyses/xyz")).toBe("/analyses/xyz");
    expect(resolveLoginRedirect({ from: "https://evil.com" }, "?next=/analyses/xyz")).toBe("/");
    expect(resolveLoginRedirect(null, "?next=//evil.com")).toBe("/");
  });
});

describe("RequireAuth", () => {
  beforeEach(() => {
    clearPostLoginRedirect();
  });

  it("preserves full internal path in state.from when signed out", () => {
    render(
      <AuthContext.Provider
        value={{
          session: null,
          user: null,
          loading: false,
          signIn: async () => null,
          signInAsGuest: async () => null,
          signOut: async () => {},
        }}
      >
        <MemoryRouter initialEntries={["/analyses/42?tab=reasons"]}>
          <Routes>
            <Route path="/login" element={<LoginProbe />} />
            <Route
              path="/analyses/:id"
              element={
                <RequireAuth>
                  <p>protected</p>
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText("login:/analyses/42?tab=reasons")).toBeInTheDocument();
  });

  it("completes a pending OAuth post-login redirect once signed in and clears storage", async () => {
    setPostLoginRedirect("/analyses/42");
    render(
      <AuthContext.Provider
        value={{
          session: { access_token: "tok" } as Session,
          user: null,
          loading: false,
          signIn: async () => null,
          signInAsGuest: async () => null,
          signOut: async () => {},
        }}
      >
        <MemoryRouter initialEntries={["/"]}>
          <Routes>
            <Route
              path="/"
              element={
                <RequireAuth>
                  <p>dashboard</p>
                </RequireAuth>
              }
            />
            <Route
              path="/analyses/:id"
              element={
                <RequireAuth>
                  <p>analysis-detail-42</p>
                </RequireAuth>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText("analysis-detail-42")).toBeInTheDocument();
    });
    expect(sessionStorage.getItem("phishlens-post-login-redirect")).toBeNull();
  });
});
