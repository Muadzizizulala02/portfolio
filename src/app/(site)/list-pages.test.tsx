// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { postCard, projectCard } from "@tests/site-fixtures";

const listPublishedProjects = vi.hoisted(() => vi.fn());
const listPublishedPosts = vi.hoisted(() => vi.fn());
const listGalleryPage = vi.hoisted(() => vi.fn());
const listAlbumsWithItems = vi.hoisted(() => vi.fn());

vi.mock("@/env", () => ({
  env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com", SITE_URL: "https://example.com" },
}));
vi.mock("@/features/projects/repository", () => ({ listPublishedProjects }));
vi.mock("@/features/posts/repository", () => ({ listPublishedPosts }));
vi.mock("@/features/gallery/repository", () => ({ listGalleryPage }));
vi.mock("@/features/gallery/album-repository", () => ({ listAlbumsWithItems }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
}));

import BlogPage, { generateMetadata as blogMetadata } from "./blog/(list)/page";
import GalleryPage, { generateMetadata as galleryMetadata } from "./gallery/page";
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
  const search = (album?: string | string[]) => ({ searchParams: Promise.resolve({ album }) });
  const japan = { id: "al1", name: "Japan 2026", slug: "japan-2026" };
  const currentFilter = () => screen.getByRole("link", { current: "page" }).textContent;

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
    listAlbumsWithItems.mockResolvedValue([]);
    render(await GalleryPage(search()));

    expect(listGalleryPage).toHaveBeenCalledWith(0, undefined);
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Gallery",
    ]);
    expect(screen.getByRole("button", { name: "Launch day" })).toBeTruthy();
  });

  it("says so when there is nothing", async () => {
    listGalleryPage.mockResolvedValue({ items: [], hasMore: false });
    listAlbumsWithItems.mockResolvedValue([]);
    render(await GalleryPage(search()));

    expect(screen.getByText("Nothing in the gallery yet.")).toBeTruthy();
  });

  it("shows the album named in the address and marks its filter", async () => {
    listAlbumsWithItems.mockResolvedValue([japan]);
    listGalleryPage.mockResolvedValue({ items: [link], hasMore: false });

    render(await GalleryPage(search("japan-2026")));

    expect(listGalleryPage).toHaveBeenLastCalledWith(0, "al1");
    expect(currentFilter()).toBe("Japan 2026");
  });

  it.each([["nope"], [["japan-2026", "japan-2026"]]])("shows All for %j", async (album) => {
    listAlbumsWithItems.mockResolvedValue([japan]);
    listGalleryPage.mockResolvedValue({ items: [link], hasMore: false });

    render(await GalleryPage(search(album)));

    expect(listGalleryPage).toHaveBeenLastCalledWith(0, undefined);
    expect(currentFilter()).toBe("All");
  });

  it("titles and addresses an album page after the album", async () => {
    listAlbumsWithItems.mockResolvedValue([japan]);

    const metadata = await galleryMetadata(search("japan-2026"));

    expect(metadata.title).toBe("Japan 2026 · Gallery");
    expect(metadata.alternates?.canonical).toBe("https://example.com/gallery?album=japan-2026");
    expect((await galleryMetadata(search())).title).toBe("Gallery");
  });
});
