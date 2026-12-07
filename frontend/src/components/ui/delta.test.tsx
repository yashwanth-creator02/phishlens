import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Delta, DeltaIcon, DeltaValue } from "./delta";

describe("Delta", () => {
  it("renders positive delta with percentage suffix", () => {
    render(
      <Delta value={8.2}>
        <DeltaIcon />
        <DeltaValue />
      </Delta>,
    );
    expect(screen.getByText("8.2%")).toBeInTheDocument();
  });

  it("renders badge variant and throws when DeltaValue is used outside Delta", () => {
    render(
      <Delta value={-3.5} variant="badge">
        <DeltaIcon variant="trend" />
        <DeltaValue />
      </Delta>,
    );
    expect(screen.getByText("3.5%")).toBeInTheDocument();
    expect(() => render(<DeltaValue />)).toThrow(/Delta/);
  });
});
