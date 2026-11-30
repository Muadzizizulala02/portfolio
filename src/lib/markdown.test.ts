import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  it("renders basic markdown and GFM", async () => {
    const html = await renderMarkdown("**hi**\n\n| a | b |\n|---|---|\n| 1 | 2 |");
    expect(html).toContain("<strong>hi</strong>");
    expect(html).toContain("<table>");
  });

  it("drops script tags", async () => {
    expect(await renderMarkdown("<script>alert(1)</script>**hi**")).not.toContain("<script");
  });

  it("neutralizes event handlers on raw images", async () => {
    const html = await renderMarkdown("<img src=x onerror=alert(1)>");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("<img");
  });

  it("neutralizes javascript: links", async () => {
    const html = await renderMarkdown("[x](javascript:alert(1))");
    expect(html).not.toContain("javascript:");
  });

  it("strips target and onclick from inline anchors", async () => {
    const html = await renderMarkdown(
      '<a href="https://example.com" target="_blank" onclick="x()">y</a>',
    );
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("target");
  });

  it("keeps safe links", async () => {
    expect(await renderMarkdown("[x](https://example.com)")).toContain(
      'href="https://example.com"',
    );
  });

  it("highlights fenced code with shiki dual themes", async () => {
    const html = await renderMarkdown("```ts\nconst a = 1\n```");
    expect(html).toContain("shiki");
    expect(html).toContain("--shiki-light");
    expect(html).toContain("--shiki-dark");
  });

  it("renders unknown languages as plain code without throwing", async () => {
    const html = await renderMarkdown("```notalang\nfoo bar\n```");
    expect(html).toContain("foo bar");
    expect(html).toContain("<pre");
    expect(html).toContain("shiki");
  });

  it("does not let user input smuggle a style attribute", async () => {
    const html = await renderMarkdown('<p style="color:red">x</p>');
    expect(html).not.toContain("style=");
  });

  describe("heading levels", () => {
    const headingTags = (html: string) => [...html.matchAll(/<(h[1-6])[\s>]/g)].map((m) => m[1]);

    it("demotes every heading one level so a body never adds an h1", async () => {
      const html = await renderMarkdown("# a\n\n## b\n\n### c\n\n#### d\n\n##### e");
      expect(headingTags(html)).toEqual(["h2", "h3", "h4", "h5", "h6"]);
    });

    it("caps at h6", async () => {
      expect(headingTags(await renderMarkdown("###### deepest"))).toEqual(["h6"]);
    });

    it("demotes setext headings", async () => {
      expect(headingTags(await renderMarkdown("Title\n=====\n\nSub\n---"))).toEqual(["h2", "h3"]);
    });

    it("renders no heading for a raw HTML heading, since sanitize drops it before demotion", async () => {
      const html = await renderMarkdown("<h1>x</h1>");
      expect(headingTags(html)).toEqual([]);
      expect(html).not.toContain("<h1");
    });

    it("keeps the heading text", async () => {
      expect(await renderMarkdown("# Title *here*")).toContain("Title <em>here</em></h2>");
    });
  });
});
