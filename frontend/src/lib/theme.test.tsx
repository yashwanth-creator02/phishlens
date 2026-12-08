import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeProvider, useTheme } from "./theme";

function Probe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme-value">{theme}</span>
      <button type="button" onClick={toggleTheme}>
        Toggle theme
      </button>
      <input aria-label="Text input" />
      <textarea aria-label="Text area" />
    </div>
  );
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
  });

  it("toggles between light and dark, updates html attributes, and persists", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-value")).toHaveTextContent("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /toggle theme/i }));

    expect(screen.getByTestId("theme-value")).toHaveTextContent("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("phishlens-theme")).toBe("dark");
  });

  it("toggles on 'd' hotkey outside typing targets, and ignores inside inputs", () => {
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    fireEvent.keyDown(document.body, { key: "d" });
    expect(screen.getByTestId("theme-value")).toHaveTextContent("dark");

    const input = screen.getByLabelText("Text input");
    fireEvent.keyDown(input, { key: "d" });
    expect(screen.getByTestId("theme-value")).toHaveTextContent("dark");

    const textarea = screen.getByLabelText("Text area");
    fireEvent.keyDown(textarea, { key: "d" });
    expect(screen.getByTestId("theme-value")).toHaveTextContent("dark");
  });
});
