import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Media } from "../schema";
import { MediaImage } from "./media-image";

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com/b" } }));

const ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

const base: Media = {
  id: ID,
  kind: "image",
  key: `media/${ID}/original`,
  contentType: "image/png",
  bytes: 1,
  width: 1000,
  height: 500,
  variantWidths: [640, 320],
  alt: "Stored alt",
  createdAt: new Date(0),
};

describe("MediaImage", () => {
  it("builds a srcset from the variants, smallest first", () => {
    const html = renderToStaticMarkup(
      <MediaImage media={base} sizes="(min-width: 768px) 50vw, 100vw" />,
    );
    expect(html).toContain(
      `srcSet="https://cdn.example.com/b/media/${ID}/320.webp 320w, https://cdn.example.com/b/media/${ID}/640.webp 640w"`,
    );
    expect(html).toContain(`src="https://cdn.example.com/b/media/${ID}/640.webp"`);
    expect(html).toContain('sizes="(min-width: 768px) 50vw, 100vw"');
    expect(html).toContain('width="1000"');
    expect(html).toContain('height="500"');
  });

  it("uses the stored alt unless one is given", () => {
    expect(renderToStaticMarkup(<MediaImage media={base} sizes="100vw" />)).toContain(
      'alt="Stored alt"',
    );
    expect(
      renderToStaticMarkup(
        <MediaImage media={base} sizes="100vw" alt="Override" className="rounded" />,
      ),
    ).toMatch(/alt="Override".*class="rounded"|class="rounded".*alt="Override"/);
  });

  it("falls back to the original without srcset when there are no variants", () => {
    const html = renderToStaticMarkup(
      <MediaImage media={{ ...base, variantWidths: [] }} sizes="100vw" />,
    );
    expect(html).not.toContain("srcSet");
    expect(html).toContain(`/media/${ID}/original`);
  });

  it("renders nothing for a non-image", () => {
    expect(
      renderToStaticMarkup(<MediaImage media={{ ...base, kind: "file" }} sizes="100vw" />),
    ).toBe("");
  });
});
