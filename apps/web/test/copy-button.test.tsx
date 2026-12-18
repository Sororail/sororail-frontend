// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CopyButton } from "@/components/CopyButton";

afterEach(cleanup);

describe("CopyButton", () => {
  it("renders a Copy button", () => {
    render(<CopyButton text="CABC123" />);
    expect(screen.getByRole("button", { name: /copy/i })).toBeTruthy();
  });

  it("announces success via live region after copy", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    // user-event installs its own clipboard on setup(); put the spy in place after it.
    Object.defineProperty(navigator, "clipboard", { configurable: true, writable: true, value: { writeText } });
    render(<CopyButton text="CABC123" />);
    await user.click(screen.getByRole("button"));
    expect(writeText).toHaveBeenCalledWith("CABC123");
    // the write is async, so the announcement lands after the click resolves
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Copied"));
  });

  it("uses a custom label as the button accessible name", () => {
    render(<CopyButton text="CABC123" label="Copy contract" />);
    expect(screen.getByRole("button", { name: /copy contract/i })).toBeTruthy();
  });

  it("renders an empty live region before copying", () => {
    render(<CopyButton text="CABC123" />);
    const live = screen.getByRole("status");
    expect(live.textContent).toBe("");
  });
});
