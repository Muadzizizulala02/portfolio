import { describe, expect, it } from "vitest";
import { imageMedia } from "@tests/site-fixtures";
import type { GalleryItem } from "./schema";
import { toGalleryView } from "./view";

const BASE = "https://cdn.example.com";
const common = { id: "g1", caption: "", date: "2026-12-01", createdAt: new Date(0), albumId: "a1" };
const clip = imageMedia({
  id: "v1",
  kind: "video",
  contentType: "video/mp4",
  width: null,
  height: null,
  variantWidths: [],
});

const upload = (
  overrides: Partial<Extract<GalleryItem, { source: "upload" }>> = {},
): GalleryItem => ({
  ...common,
  source: "upload",
  media: imageMedia({ width: 800, height: 600, variantWidths: [320, 640] }),
  thumbnail: null,
  ...overrides,
});

describe("toGalleryView", () => {
  it("describes a photo with its shape, variants and a dated alt text", () => {
    const view = toGalleryView(upload(), BASE);
    const image = {
      src: `${BASE}/media/m1/640.webp`,
      srcSet: `${BASE}/media/m1/320.webp 320w, ${BASE}/media/m1/640.webp 640w`,
    };

    expect(view).toEqual({
      id: "g1",
      caption: "",
      date: "2026-12-01",
      albumId: "a1",
      alt: "Photo from 1 Dec 2026",
      aspect: 0.75,
      thumbnail: image,
      content: { type: "photo", image },
    });
  });

  it("uses the caption as alt text", () => {
    expect(toGalleryView({ ...upload(), caption: "Sunset" }, BASE).alt).toBe("Sunset");
  });

  it("shapes a video like its poster and plays the original", () => {
    const poster = imageMedia({ id: "p1", width: 1080, height: 1920 });
    const view = toGalleryView(upload({ media: clip, thumbnail: poster }), BASE);

    expect(view.aspect).toBe(1920 / 1080);
    expect(view.content).toEqual({
      type: "video",
      src: `${BASE}/media/v1/original`,
      poster: `${BASE}/media/p1/1280.webp`,
    });
  });

  it("gives a video without a poster a 16:9 placeholder", () => {
    const view = toGalleryView(upload({ media: clip }), BASE);

    expect(view.thumbnail).toBeNull();
    expect(view.aspect).toBe(9 / 16);
    expect(view.content).toMatchObject({ type: "video", poster: null });
  });

  it("embeds a link with the provider thumbnail", () => {
    const view = toGalleryView(
      {
        ...common,
        source: "link",
        videoUrl: "https://youtu.be/dQw4w9WgXcQ",
        thumbnailUrl: "https://i.example/a.jpg",
      },
      BASE,
    );

    expect(view).toMatchObject({
      alt: "Video from 1 Dec 2026",
      aspect: 9 / 16,
      thumbnail: { src: "https://i.example/a.jpg" },
      content: { type: "embed", src: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" },
    });
  });
});
