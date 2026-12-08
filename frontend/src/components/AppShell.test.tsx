import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { SessionProvider } from "../auth";
import { AppShell } from "./AppShell";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
  document.documentElement.removeAttribute("data-theme");
});

function renderShell(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <SessionProvider>
        <AppShell />
      </SessionProvider>
    </MemoryRouter>,
  );
}

describe("AppShell", () => {
  it("marks the active route", () => {
    renderShell("/history");
    expect(screen.getByRole("link", { name: /^history$/i })).toHaveAttribute("aria-current", "page");
  });

  it("separates the working screens from the reference screens", () => {
    renderShell("/");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^dashboard$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^history$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^model$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^how it works$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^status$/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^profile$/i })).toBeInTheDocument();
  });

  it("renders sidebar toggle button that collapses and expands sidebar", () => {
    renderShell("/");
    const toggleBtn = screen.getByRole("button", { name: /collapse sidebar/i });
    expect(toggleBtn).toBeInTheDocument();
    fireEvent.click(toggleBtn);
    expect(screen.getByRole("button", { name: /expand sidebar/i })).toBeInTheDocument();
  });

  it("renders theme toggle and refresh button in the header", () => {
    renderShell("/");
    const toggle = screen.getByRole("button", { name: /theme/i });
    expect(toggle).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-pressed");
    fireEvent.click(toggle);
    expect(toggle).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /refresh/i })).toBeInTheDocument();
  });

  it("updates page title and header breadcrumb per route without stealing focus", () => {
    renderShell("/history");
    expect(document.title).toBe("History | PhishLens");
    expect(screen.getByRole("navigation", { name: "breadcrumb" })).toHaveTextContent("History");
    expect(screen.getByText("PhishLens v0.2.0")).toBeInTheDocument();
    const menuBtn = screen.getByRole("button", { name: /toggle navigation menu/i });
    expect(document.activeElement).not.toBe(menuBtn);
  });
});
