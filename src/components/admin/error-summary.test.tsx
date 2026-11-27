// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ErrorSummary } from "./error-summary";

afterEach(cleanup);

describe("ErrorSummary", () => {
  it("renders nothing without errors", () => {
    const { container } = render(<ErrorSummary />);
    expect(container.firstChild).toBeNull();
  });

  it("shows the error and a labelled list of field errors in an alert", () => {
    render(
      <ErrorSummary
        error="Check the highlighted fields"
        fieldErrors={{ name: ["Name is required"], "links.0.url": ["Bad url"] }}
        labels={{ name: "Name" }}
      />,
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Check the highlighted fields");
    expect(alert.textContent).toContain("Name: Name is required");
    expect(alert.textContent).toContain("links.0.url: Bad url");
  });

  it("shows only the error when there are no field errors", () => {
    render(<ErrorSummary error="Something broke" />);
    expect(screen.getByRole("alert").textContent).toBe("Something broke");
  });
});
