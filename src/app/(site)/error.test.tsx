// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SiteError from "./error";

afterEach(cleanup);

describe("(site) error boundary", () => {
  const error = Object.assign(new Error('relation "profile" does not exist at Db.query'), {
    digest: "4242",
  });

  it("shows a calm message without the error details or a stack", () => {
    const { container } = render(<SiteError error={error} retry={vi.fn()} reset={vi.fn()} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Something went wrong");
    expect(container.textContent).not.toContain("relation");
    expect(container.textContent).not.toContain("Db.query");
  });

  it("retries the segment when the Visitor asks to try again", () => {
    const retry = vi.fn();
    render(<SiteError error={error} retry={retry} reset={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
