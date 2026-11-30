import { describe, expect, it, vi } from "vitest";
import type { Media } from "./schema";
import { mediaUrl } from "./url";

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "http://localhost:9000/bucket" } }));

const BASE = "https://cdn.example.com/portfolio";
const ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

function image(variantWidths: number[]): Media {
  return {
    id: ID,
    kind: "image",
    key: `media/${ID}/original`,
    contentType: "image/png",
    bytes: 1,
    width: 2400,
    height: 1200,
    variantWidths,
    alt: "",
    createdAt: new Date(0),
    finalizedAt: new Date(0),
  };
}

const pdf: Media = {
  ...image([]),
  kind: "file",
  contentType: "application/pdf",
  width: null,
  height: null,
};

describe("mediaUrl", () => {
  it("returns the largest variant when no width is given", () => {
    expect(mediaUrl(image([320, 640, 1280]), undefined, BASE)).toBe(
      `${BASE}/media/${ID}/1280.webp`,
    );
  });

  it("picks the smallest variant at or above the requested width", () => {
    const media = image([320, 640, 1280, 1920]);
    expect(mediaUrl(media, 500, BASE)).toBe(`${BASE}/media/${ID}/640.webp`);
    expect(mediaUrl(media, 640, BASE)).toBe(`${BASE}/media/${ID}/640.webp`);
    expect(mediaUrl(media, 1, BASE)).toBe(`${BASE}/media/${ID}/320.webp`);
  });

  it("falls back to the largest variant when the request is bigger than all of them", () => {
    expect(mediaUrl(image([320, 640]), 4000, BASE)).toBe(`${BASE}/media/${ID}/640.webp`);
  });

  it("does not depend on the order of variant widths", () => {
    expect(mediaUrl(image([640, 320]), 400, BASE)).toBe(`${BASE}/media/${ID}/640.webp`);
  });

  it("returns the original for files, ignoring width", () => {
    expect(mediaUrl(pdf, undefined, BASE)).toBe(`${BASE}/media/${ID}/original`);
    expect(mediaUrl(pdf, 320, BASE)).toBe(`${BASE}/media/${ID}/original`);
  });

  it("never points at an image original", () => {
    expect(mediaUrl(image([]), 320, BASE)).toBe("");
    expect(mediaUrl(image([320, 640]), 4000, BASE)).not.toContain("original");
  });

  it("ignores a trailing slash on the base url", () => {
    expect(mediaUrl(pdf, undefined, `${BASE}/`)).toBe(`${BASE}/media/${ID}/original`);
  });

  it("defaults the base url to PUBLIC_MEDIA_BASE_URL", () => {
    expect(mediaUrl(pdf)).toBe(`http://localhost:9000/bucket/media/${ID}/original`);
  });
});

describe("mediaUrl for video", () => {
  it("links the original, which is served as uploaded", () => {
    const video = { id: "v1", kind: "video", variantWidths: [] } as unknown as Parameters<
      typeof mediaUrl
    >[0];
    expect(mediaUrl(video)).toBe("http://localhost:9000/bucket/media/v1/original");
  });
});
