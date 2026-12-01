// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { postCard, projectCard } from "@tests/site-fixtures";

const listPublishedProjects = vi.hoisted(() => vi.fn());
const listPublishedPosts = vi.hoisted(() => vi.fn());
const listGalleryPage = vi.hoisted(() => vi.fn());

vi.mock("@/env", () => ({
  env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com", SITE_URL: "https://example.com" },
}));
vi.mock("@/features/projects/repository", () => ({ listPublishedProjects }));
vi.mock("@/features/posts/repository", () => ({ listPublishedPosts }));
vi.mock("@/features/gallery/repository", () => ({ listGalleryPage }));

import BlogPage, { generateMetadata as blogMetadata } from "./blog/(list)/page";
import GalleryPage from "./gallery/page";
import NotFound from "./not-found";
import ProjectsPage, { generateMetadata as projectsMetadata } from "./projects/(list)/page";

afterEach(cleanup);

describe("Projects page", () => {
  it("lists every published Project with h2 card headings under one h1", async () => {
    listPublishedProjects.mockResolvedValue([
      projectCard(),
      projectCard({ id: "p2", slug: "tide", title: "Tide" }),
    ]);
    render(await ProjectsPage());
    expect(listPublishedProjects).toHaveBeenCalledWith();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Projects",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Ledgerline",
      "Tide",
    ]);
  });

  it("says so when nothing is published yet", async () => {
    listPublishedProjects.mockResolvedValue([]);
    render(await ProjectsPage());
    expect(screen.getByText("No projects published yet.")).toBeTruthy();
  });
});

describe("Blog page", () => {
  it("lists published Posts linking to their detail pages", async () => {
    listPublishedPosts.mockResolvedValue([postCard()]);
    render(await BlogPage());
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Blog",
    ]);
    expect(screen.getByRole("link", { name: /Why the queue/ }).getAttribute("href")).toBe(
      "/blog/why-postgres",
    );
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
      "Why the queue lives in Postgres",
    );
  });

  it("centers the page so a few Posts leave no empty side", async () => {
    listPublishedPosts.mockResolvedValue([postCard()]);
    const { container } = render(await BlogPage());
    expect((container.firstChild as HTMLElement).className).toContain("mx-auto");
    const cards = screen.getByRole("link", { name: /Why the queue/ }).parentElement!.parentElement!;
    expect(cards.className).toContain("justify-center");
  });

  it("says so when nothing is published yet", async () => {
    listPublishedPosts.mockResolvedValue([]);
    render(await BlogPage());
    expect(screen.getByText("No posts published yet.")).toBeTruthy();
  });
});

describe("list page metadata", () => {
  it("titles, describes and canonicalises the Projects page", () => {
    expect(projectsMetadata()).toMatchObject({
      title: "Projects",
      description: expect.stringContaining("built"),
      alternates: { canonical: "https://example.com/projects" },
      openGraph: { url: "https://example.com/projects" },
      twitter: { card: "summary_large_image" },
    });
  });

  it("titles, describes and canonicalises the Blog page", () => {
    expect(blogMetadata()).toMatchObject({
      title: "Blog",
      description: expect.stringContaining("software"),
      alternates: { canonical: "https://example.com/blog" },
      openGraph: { url: "https://example.com/blog" },
    });
  });
});

describe("Not found page", () => {
  it("has one h1 and links back home", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Page not found");
    expect(screen.getByRole("link", { name: "Back to home" }).getAttribute("href")).toBe("/");
  });
});

describe("Gallery page", () => {
  const link = {
    id: "g1",
    caption: "Launch day",
    date: "2026-12-01",
    createdAt: new Date(0),
    source: "link",
    videoUrl: "https://youtu.be/dQw4w9WgXcQ",
    thumbnailUrl: null,
  };

  it("lists the first page of items under one h1", async () => {
    listGalleryPage.mockResolvedValue({ items: [link], hasMore: false });
    render(await GalleryPage());

    expect(listGalleryPage).toHaveBeenCalledWith(0);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Gallery",
    ]);
    expect(screen.getByRole("button", { name: "Launch day" })).toBeTruthy();
  });

  it("says so when there is nothing", async () => {
    listGalleryPage.mockResolvedValue({ items: [], hasMore: false });
    render(await GalleryPage());

    expect(screen.getByText("Nothing in the gallery yet.")).toBeTruthy();
  });
});
