// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { imageMedia, projectCard } from "@tests/site-fixtures";

const notFound = vi.hoisted(() => vi.fn());
const getPublishedProject = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/env", () => ({
  env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com", SITE_URL: "https://example.com" },
}));
vi.mock("@/features/projects/repository", () => ({ getPublishedProject }));
vi.mock("@/features/github/components/repo-stats-badge", () => ({
  RepoStatsBadge: ({ repo }: { repo: string }) => <span data-testid="repo-stats">{repo}</span>,
}));

// happy-dom would try to load a real iframe and log errors.
vi.mock("@/components/site/video-embed", () => ({
  VideoEmbed: ({ src, title }: { src: string; title: string }) => (
    <div data-testid="video" data-src={src} title={title} />
  ),
}));

import ProjectPage, { generateMetadata } from "./page";

const NOT_FOUND = new Error("NEXT_HTTP_ERROR_FALLBACK;404");

const detail = {
  ...projectCard(),
  githubRepo: "ada/ledgerline",
  liveUrl: "https://ledgerline.dev",
  demoEmbedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  demoVideo: null,
  bodyHtml: "<p>How it works.</p>",
  screenshots: [{ media: imageMedia({ id: "s1", alt: "" }), caption: "The dashboard" }],
  thumbnail: imageMedia({ alt: "" }),
};

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

afterEach(cleanup);

describe("Project page", () => {
  beforeEach(() => {
    notFound.mockReset().mockImplementation(() => {
      throw NOT_FOUND;
    });
    getPublishedProject.mockReset().mockResolvedValue(detail);
  });

  it("calls notFound for a draft, unknown or invalid slug (the repository returns null)", async () => {
    getPublishedProject.mockResolvedValue(null);
    await expect(ProjectPage(params("draft-project"))).rejects.toBe(NOT_FOUND);
    expect(getPublishedProject).toHaveBeenCalledWith("draft-project");
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("returns noindex metadata and does not throw from generateMetadata for a missing Project", async () => {
    getPublishedProject.mockResolvedValue(null);
    await expect(generateMetadata(params("nope"))).resolves.toEqual({
      title: "Not found",
      robots: { index: false },
    });
    expect(notFound).not.toHaveBeenCalled();
  });

  it("describes the page with the tagline and sets canonical, openGraph and twitter", async () => {
    await expect(generateMetadata(params("ledgerline"))).resolves.toMatchObject({
      title: "Ledgerline",
      description: "Self-hosted invoicing with Stripe sync",
      alternates: { canonical: "https://example.com/projects/ledgerline" },
      openGraph: { type: "website", url: "https://example.com/projects/ledgerline" },
      twitter: { card: "summary_large_image" },
    });
  });

  it("renders the title, links, repo stats, demo, write-up, stack and screenshots", async () => {
    const { container } = render(await ProjectPage(params("ledgerline")));
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Ledgerline",
    ]);
    const live = screen.getByRole("link", { name: /Live site/ });
    expect(live.getAttribute("href")).toBe("https://ledgerline.dev");
    expect(live.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByRole("link", { name: /Source on GitHub/ }).getAttribute("href")).toBe(
      "https://github.com/ada/ledgerline",
    );
    expect(screen.getByTestId("repo-stats").textContent).toBe("ada/ledgerline");
    const video = screen.getByTestId("video");
    expect(video.getAttribute("data-src")).toBe(detail.demoEmbedUrl);
    expect(video.getAttribute("title")).toBe("Ledgerline demo video");
    expect(container.querySelector(".prose")?.innerHTML).toBe("<p>How it works.</p>");
    expect(screen.getByRole("img", { name: "Ledgerline" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "The dashboard" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Tech stack",
      "Demo",
    ]);
  });

  it("centers the page in one column", async () => {
    const { container } = render(await ProjectPage(params("ledgerline")));
    const article = container.querySelector("article")!;
    expect(article.className).toContain("mx-auto");
    expect(article.className).not.toContain("grid-cols-2");
    expect(container.querySelector(".prose")!.className).not.toContain("max-w-");
  });

  it("shows the thumbnail as the first slide of the screenshot slider", async () => {
    render(await ProjectPage(params("ledgerline")));
    const slider = screen.getByRole("list", { name: "Screenshots" });
    expect([...slider.querySelectorAll("img")].map((img) => img.alt)).toEqual([
      "Ledgerline",
      "The dashboard",
    ]);
  });

  it("shows the thumbnail in the slider even without screenshots", async () => {
    getPublishedProject.mockResolvedValue({ ...detail, screenshots: [] });
    render(await ProjectPage(params("ledgerline")));
    expect(screen.getByRole("img", { name: "Ledgerline" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Next slide" })).toBeNull();
  });

  it("plays an uploaded demo video instead of the linked one", async () => {
    getPublishedProject.mockResolvedValue({
      ...detail,
      demoVideo: imageMedia({ id: "v1", kind: "video", variantWidths: [] }),
    });
    const { container } = render(await ProjectPage(params("ledgerline")));
    const player = container.querySelector("video");
    expect(player?.getAttribute("src")).toBe("https://cdn.example.com/media/v1/original");
    expect(player?.hasAttribute("controls")).toBe(true);
    expect(player?.getAttribute("aria-label")).toBe("Ledgerline demo video");
    expect(screen.queryByTestId("video")).toBeNull();
  });

  it("leaves out optional parts the Project does not have", async () => {
    getPublishedProject.mockResolvedValue({
      ...detail,
      githubRepo: null,
      liveUrl: null,
      demoEmbedUrl: null,
      bodyHtml: null,
      screenshots: [],
      skills: [],
      thumbnail: null,
    });
    const { container } = render(await ProjectPage(params("ledgerline")));
    expect(screen.queryByTestId("repo-stats")).toBeNull();
    expect(screen.queryAllByRole("link")).toEqual([]);
    expect(container.querySelector("[data-testid=video], .prose, img")).toBeNull();
    expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
  });
});
