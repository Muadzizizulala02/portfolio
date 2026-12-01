import type { GalleryView } from "@/features/gallery/view";

export const galleryView = (overrides: Partial<GalleryView> = {}): GalleryView => ({
  id: "g1",
  albumId: null,
  caption: "",
  date: "2026-12-01",
  alt: "Photo from 1 Dec 2026",
  aspect: 1,
  thumbnail: { src: "https://cdn.example.com/a.webp" },
  content: { type: "photo", image: { src: "https://cdn.example.com/a.webp" } },
  ...overrides,
});
