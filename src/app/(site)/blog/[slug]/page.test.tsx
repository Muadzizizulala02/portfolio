// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { imageMedia, postCard } from "@tests/site-fixtures";

const notFound = vi.hoisted(() => vi.fn());
const getPublishedPost = vi.hoisted(() => vi.fn());
const getReactionSummary = vi.hoisted(() => vi.fn());
const ReactionBar = vi.hoisted(() =>
  vi.fn(({ slug }: { slug: string }) => <div data-testid="reactions">{slug}</div>),
);

vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/env", () => ({
  env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com", SITE_URL: "https://example.com" },
}));
vi.mock("@/features/posts/repository", () => ({ getPublishedPost }));
vi.mock("@/features/reactions/repository", () => ({ getReactionSummary }));
vi.mock("@/features/reactions/components/reaction-bar", () => ({ ReactionBar }));

import PostPage, { generateMetadata } from "./page";

const NOT_FOUND = new Error("NEXT_HTTP_ERROR_FALLBACK;404");
const SUMMARY = {
  counts: { thumbsup: 1, heart: 2, fire: 0, tada: 0, thinking: 0 },
  mine: [],
};

const detail = { ...postCard(), cover: imageMedia({ alt: "" }), bodyHtml: "<p>Body.</p>" };
const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

afterEach(cleanup);

describe("Post page", () => {
  beforeEach(() => {
    notFound.mockReset().mockImplementation(() => {
      throw NOT_FOUND;
    });
    getPublishedPost.mockReset().mockResolvedValue(detail);
    getReactionSummary.mockReset().mockResolvedValue(SUMMARY);
    ReactionBar.mockClear();
  });

  it("calls notFound for a draft, unknown or invalid slug and loads no Reactions", async () => {
    getPublishedPost.mockResolvedValue(null);
    await expect(PostPage(params("draft-post"))).rejects.toBe(NOT_FOUND);
    expect(getPublishedPost).toHaveBeenCalledWith("draft-post");
    expect(getReactionSummary).not.toHaveBeenCalled();
  });

  it("returns noindex metadata and does not throw from generateMetadata for a missing Post", async () => {
    getPublishedPost.mockResolvedValue(null);
    await expect(generateMetadata(params("nope"))).resolves.toEqual({
      title: "Not found",
      robots: { index: false },
    });
    expect(notFound).not.toHaveBeenCalled();
  });

  it("describes the page with the excerpt and sets canonical, openGraph article and twitter", async () => {
    const meta = await generateMetadata(params("why-postgres"));
    expect(meta).toMatchObject({
      title: "Why the queue lives in Postgres",
      description: "Dropping Redis from a side project.",
      alternates: { canonical: "https://example.com/blog/why-postgres" },
      openGraph: { type: "article", url: "https://example.com/blog/why-postgres" },
      twitter: { card: "summary_large_image" },
    });
    expect(meta.openGraph).toMatchObject({ publishedTime: "2026-10-14T09:00:00.000Z" });
  });

  it("renders the article with date, read time, cover and prose body", async () => {
    const { container } = render(await PostPage(params("why-postgres")));
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Why the queue lives in Postgres",
    ]);
    expect(container.querySelector("article time")?.getAttribute("datetime")).toBe(
      "2026-10-14T09:00:00.000Z",
    );
    expect(container.textContent).toContain("6 min read");
    expect(screen.getByRole("img", { name: "Why the queue lives in Postgres" })).toBeTruthy();
    expect(container.querySelector(".prose")?.innerHTML).toBe("<p>Body.</p>");
  });

  it("passes ReactionBar a visitor-less initial summary for the Post", async () => {
    render(await PostPage(params("why-postgres")));
    expect(getReactionSummary).toHaveBeenCalledWith("b1");
    expect(ReactionBar.mock.calls[0]?.[0]).toEqual({ slug: "why-postgres", initial: SUMMARY });
  });

  it("centers the post in one column with a framed cover", async () => {
    const { container } = render(await PostPage(params("why-postgres")));
    const article = container.querySelector("article")!;
    expect(article.className).toContain("mx-auto");
    expect(article.className).toContain("text-center");
    expect(container.querySelector(".prose")!.className).toContain("text-left");
    expect(container.querySelector(".prose")!.className).not.toContain("max-w-");
    expect(container.querySelector("img")!.className).toContain("aspect-video");
  });

  it("renders without a cover", async () => {
    getPublishedPost.mockResolvedValue({ ...detail, cover: null });
    const { container } = render(await PostPage(params("why-postgres")));
    expect(container.querySelector("img")).toBeNull();
  });
});
