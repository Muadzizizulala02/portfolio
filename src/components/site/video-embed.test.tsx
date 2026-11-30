import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { VideoEmbed } from "./video-embed";

const SRC = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";

// Static markup in node: a DOM environment would try to load the iframe and log errors.
const renderEmbed = (title = "Demo") =>
  renderToStaticMarkup(<VideoEmbed src={SRC} title={title} />);

describe("VideoEmbed", () => {
  it("renders an iframe with the embed url and a title", () => {
    const html = renderEmbed("Ledgerline demo");
    expect(html).toMatch(
      /<iframe [^>]*src="https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ"/,
    );
    expect(html).toContain('title="Ledgerline demo"');
  });

  it("loads lazily with a strict referrer and only fullscreen and picture-in-picture", () => {
    const html = renderEmbed();
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('allow="fullscreen; picture-in-picture"');
    expect(html).toContain('referrerPolicy="strict-origin-when-cross-origin"');
    expect(html).not.toContain("allowFullScreen");
  });

  it("sits in a 16:9 box so the layout does not shift", () => {
    expect(renderEmbed()).toMatch(/^<div class="aspect-video /);
  });
});
