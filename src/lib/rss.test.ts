import { afterEach, describe, expect, it, vi } from "vitest";
import { postCard } from "@tests/site-fixtures";
import { buildRss } from "./rss";

const site = { url: "https://example.com", title: "Ada", description: "Notes" };

afterEach(() => vi.useRealTimers());

describe("buildRss", () => {
  it("escapes titles and uses absolute links", () => {
    const xml = buildRss([postCard({ title: "A & B <c>", excerpt: `Say "hi" & it's <b>` })], site);
    expect(xml).toContain("<title>A &amp; B &lt;c&gt;</title>");
    expect(xml).toContain(
      "<description>Say &quot;hi&quot; &amp; it&apos;s &lt;b&gt;</description>",
    );
    expect(xml).toContain("<link>https://example.com/blog/why-postgres</link>");
    expect(xml).not.toContain("<c>");
  });

  it("gives each item a permalink guid and an RFC-822 pubDate", () => {
    const xml = buildRss([postCard()], site);
    expect(xml).toContain('<guid isPermaLink="true">https://example.com/blog/why-postgres</guid>');
    expect(xml).toContain("<pubDate>Wed, 14 Oct 2026 09:00:00 GMT</pubDate>");
  });

  it("describes the channel with a self link and the newest post as lastBuildDate", () => {
    const xml = buildRss(
      [
        postCard({ id: "2", slug: "new", publishedAt: new Date("2026-11-01T00:00:00Z") }),
        postCard({ id: "1", slug: "old", publishedAt: new Date("2026-01-01T00:00:00Z") }),
      ],
      site,
    );
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
    expect(xml).toContain("<title>Ada</title>");
    expect(xml).toContain("<link>https://example.com</link>");
    expect(xml).toContain("<description>Notes</description>");
    expect(xml).toContain(
      '<atom:link href="https://example.com/rss.xml" rel="self" type="application/rss+xml"/>',
    );
    expect(xml).toContain("<lastBuildDate>Sun, 01 Nov 2026 00:00:00 GMT</lastBuildDate>");
  });

  it("renders a valid empty feed with the current time as lastBuildDate", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
    const xml = buildRss([], site);
    expect(xml).not.toContain("<item>");
    expect(xml).toContain("<lastBuildDate>Thu, 24 Dec 2026 10:00:00 GMT</lastBuildDate>");
    expect(xml).toContain("</channel></rss>");
  });

  it("normalises a trailing slash on the site URL", () => {
    const xml = buildRss([postCard()], { ...site, url: "https://example.com/" });
    expect(xml).toContain("<link>https://example.com/blog/why-postgres</link>");
    expect(xml).toContain('href="https://example.com/rss.xml"');
  });

  it("drops characters that are illegal in XML", () => {
    const xml = buildRss([postCard({ title: "bad\u0000title\u000b" })], site);
    expect(xml).toContain("<title>badtitle</title>");
  });
});
