// @vitest-environment happy-dom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownBody } from "./markdown-body";

describe("MarkdownBody", () => {
  it("renders provided html with the given class", () => {
    const { container } = render(<MarkdownBody html="<p>hello</p>" className="prose" />);
    const root = container.firstElementChild;
    expect(root?.className).toBe("prose");
    expect(root?.innerHTML).toBe("<p>hello</p>");
  });

  it("renders without a className", () => {
    const { container } = render(<MarkdownBody html="<p>x</p>" />);
    expect(container.querySelector("p")?.textContent).toBe("x");
  });
});
