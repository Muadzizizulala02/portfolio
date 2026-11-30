import type { Media } from "@/features/media/schema";
import type { PostCard } from "@/features/posts/schema";
import type { ProjectCard } from "@/features/projects/schema";

export const imageMedia = (overrides: Partial<Media> = {}): Media => ({
  id: "m1",
  kind: "image",
  key: "media/m1/original",
  contentType: "image/png",
  bytes: 1,
  width: 1280,
  height: 720,
  variantWidths: [320, 640, 1280],
  alt: "Stored alt",
  createdAt: new Date(0),
  finalizedAt: new Date(0),
  ...overrides,
});

export const projectCard = (overrides: Partial<ProjectCard> = {}): ProjectCard => ({
  id: "p1",
  slug: "ledgerline",
  title: "Ledgerline",
  tagline: "Self-hosted invoicing with Stripe sync",
  thumbnail: null,
  featured: true,
  status: "published",
  skills: [
    { id: "s1", name: "TypeScript", iconSlug: "typescript" },
    { id: "s2", name: "PostgreSQL", iconSlug: "postgresql" },
  ],
  ...overrides,
});

export const postCard = (overrides: Partial<PostCard> = {}): PostCard => ({
  id: "b1",
  slug: "why-postgres",
  title: "Why the queue lives in Postgres",
  excerpt: "Dropping Redis from a side project.",
  cover: null,
  publishedAt: new Date("2026-10-14T09:00:00Z"),
  readTimeMinutes: 6,
  ...overrides,
});
