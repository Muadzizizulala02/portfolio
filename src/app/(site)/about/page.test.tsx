// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const repo = vi.hoisted(() => ({
  getProfile: vi.fn(),
  listSkillsByCategory: vi.fn(),
  findMediaById: vi.fn(),
  renderMarkdown: vi.fn(async (md: string) => `<p>${md}</p>`),
}));

vi.mock("@/env", () => ({
  env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com", SITE_URL: "https://example.com" },
}));
vi.mock("@/features/profile/repository", () => ({ getProfile: repo.getProfile }));
vi.mock("@/features/skills/repository", () => ({
  listSkillsByCategory: repo.listSkillsByCategory,
}));
vi.mock("@/features/media/repository", () => ({ findMediaById: repo.findMediaById }));
vi.mock("@/lib/markdown", () => ({ renderMarkdown: repo.renderMarkdown }));

import AboutPage, { generateMetadata } from "./page";

const RESUME_ID = "r1";
const profile = {
  id: 1,
  name: "Ada Lovelace",
  headline: "Engineer",
  bio: "I build engines.",
  currentFocus: "Writing about Postgres.",
  contactEmail: "ada@example.com",
  avatarMediaId: null,
  resumeMediaId: null,
  updatedAt: new Date(0),
};

const skillGroups = [
  {
    category: { id: "c1", name: "Languages", position: 0 },
    skills: [
      {
        id: "s1",
        categoryId: "c1",
        name: "TypeScript",
        iconSlug: "typescript",
        iconMediaId: null,
        url: null,
        note: "Daily driver",
        position: 0,
      },
      {
        id: "s2",
        categoryId: "c1",
        name: "Go",
        iconSlug: "go",
        iconMediaId: null,
        url: "https://go.dev",
        note: null,
        position: 1,
      },
    ],
  },
];

// Icons are aria-hidden, but their <title> still lands in textContent.
function visibleText(element: Element): string {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll("[aria-hidden='true']").forEach((node) => node.remove());
  return copy.textContent ?? "";
}

afterEach(cleanup);

describe("About page", () => {
  beforeEach(() => {
    repo.getProfile.mockReset().mockResolvedValue(profile);
    repo.listSkillsByCategory.mockReset().mockResolvedValue(skillGroups);
    repo.findMediaById.mockReset().mockResolvedValue({});
  });

  it("describes the page with the Profile headline and sets the canonical URL", async () => {
    await expect(generateMetadata()).resolves.toMatchObject({
      title: "About",
      description: "Engineer",
      alternates: { canonical: "https://example.com/about" },
      openGraph: { url: "https://example.com/about" },
    });
  });

  it("describes the page without a headline before a Profile exists", async () => {
    repo.getProfile.mockResolvedValue(null);
    const meta = await generateMetadata();
    expect(meta.title).toBe("About");
    expect(meta).not.toHaveProperty("description");
  });

  it("renders bio, current focus and Skills grouped by Skill Category, in spec order", async () => {
    const { container } = render(await AboutPage());
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "About",
    ]);
    expect(container.querySelector(".prose")?.innerHTML).toBe("<p>I build engines.</p>");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Current focus",
      "Skills",
    ]);
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Languages");
  });

  it("puts the introduction and résumé in one column, focus and Skills in the other", async () => {
    repo.getProfile.mockResolvedValue({ ...profile, resumeMediaId: RESUME_ID });
    repo.findMediaById.mockResolvedValue({
      [RESUME_ID]: { id: RESUME_ID, kind: "file", variantWidths: [], alt: "" },
    });
    const { container } = render(await AboutPage());
    const intro = container.querySelector("[data-about-column='intro']");
    const details = container.querySelector("[data-about-column='details']");
    expect(intro?.contains(screen.getByRole("heading", { level: 1 }))).toBe(true);
    expect(intro?.contains(screen.getByRole("link", { name: /Download résumé/ }))).toBe(true);
    expect(details?.querySelector("#focus")).toBeTruthy();
    expect(details?.querySelector("#skills")).toBeTruthy();
  });

  it("gives Skill chips accessible names, and links a Skill that has a url", async () => {
    const { container } = render(await AboutPage());
    const chips = [...container.querySelectorAll("#skills li")];
    expect(chips.map(visibleText)).toEqual(["TypeScript: Daily driver", "Go (opens in new tab)"]);
    const go = screen.getByRole("link", { name: /Go/ });
    expect(go.getAttribute("href")).toBe("https://go.dev");
    expect(go.getAttribute("target")).toBe("_blank");
  });

  it("hides the résumé download when there is no résumé", async () => {
    render(await AboutPage());
    expect(screen.queryByRole("link", { name: /résumé/i })).toBeNull();
    expect(repo.findMediaById).toHaveBeenCalledWith([]);
  });

  it("offers the résumé download from its public file url", async () => {
    repo.getProfile.mockResolvedValue({ ...profile, resumeMediaId: RESUME_ID });
    repo.findMediaById.mockResolvedValue({
      [RESUME_ID]: { id: RESUME_ID, kind: "file", variantWidths: [], alt: "" },
    });
    render(await AboutPage());
    expect(screen.getByRole("link", { name: /Download résumé/ }).getAttribute("href")).toBe(
      `https://cdn.example.com/media/${RESUME_ID}/original`,
    );
  });

  it("still lists Skills before a Profile exists, without bio sections", async () => {
    repo.getProfile.mockResolvedValue(null);
    const { container } = render(await AboutPage());
    expect(container.querySelector(".prose")).toBeNull();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Skills",
    ]);
  });
});
