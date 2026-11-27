// @vitest-environment happy-dom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SimpleIcon } from "./simple-icon";

describe("SimpleIcon", () => {
  it("renders an accessible inline svg for a known slug", () => {
    const { container } = render(<SimpleIcon slug="react" className="size-6" />);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("role")).toBe("img");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg?.getAttribute("class")).toBe("size-6");
    expect(svg?.querySelector("title")?.textContent).toBe("React");
    expect(svg?.querySelector("path")?.getAttribute("d")).toMatch(/^M/);
  });

  it("renders nothing for an unknown slug", () => {
    const { container } = render(<SimpleIcon slug="not-a-real-icon" />);
    expect(container.firstChild).toBeNull();
  });
});
