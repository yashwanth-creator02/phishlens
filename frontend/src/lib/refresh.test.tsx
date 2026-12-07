import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RefreshProvider, useRefresh } from "./refresh";

function Probe() {
  const { refreshKey, triggerRefresh } = useRefresh();
  return (
    <div>
      <span data-testid="refresh-key">{refreshKey}</span>
      <button type="button" onClick={triggerRefresh}>
        Refresh
      </button>
    </div>
  );
}

describe("RefreshProvider", () => {
  it("increments refreshKey when triggerRefresh is called", () => {
    render(
      <RefreshProvider>
        <Probe />
      </RefreshProvider>,
    );
    expect(screen.getByTestId("refresh-key")).toHaveTextContent("0");
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    expect(screen.getByTestId("refresh-key")).toHaveTextContent("1");
  });

  it("provides a safe no-op fallback outside RefreshProvider", () => {
    render(<Probe />);
    expect(screen.getByTestId("refresh-key")).toHaveTextContent("0");
    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    expect(screen.getByTestId("refresh-key")).toHaveTextContent("0");
  });
});
