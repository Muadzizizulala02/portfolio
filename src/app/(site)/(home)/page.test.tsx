// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { projectCard } from "@tests/site-fixtures";

const repo = vi.hoisted(() => ({
  getProfile: vi.fn(),
  listSocialLinks: vi.fn(),
  listExperiences: vi.fn(),
  listPublishedProjects: vi.fn(),
  listCertificates: vi.fn(),
  findMediaById: vi.fn(),
  githubUsername: vi.fn(),
}));

vi.mock("@/env", () => ({
  env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com", SITE_URL: "https://example.com" },
}));
vi.mock("@/features/profile/repository", () => ({
  getProfile: repo.getProfile,
  listSocialLinks: repo.listSocialLinks,
}));
vi.mock("@/features/experience/repository", () => ({ listExperiences: repo.listExperiences }));
vi.mock("@/features/projects/repository", () => ({
  listPublishedProjects: repo.listPublishedProjects,
}));
vi.mock("@/features/certificates/repository", () => ({
  listCertificates: repo.listCertificates,
}));
vi.mock("@/features/media/repository", () => ({ findMediaById: repo.findMediaById }));
vi.mock("@/features/github/username", () => ({ githubUsername: repo.githubUsername }));
vi.mock("@/components/site/contributions-section", () => ({
  ContributionsFallback: () => null,
  ContributionsSection: ({ username }: { username: string }) => (
    <svg data-testid={`graph-${username}`} />
  ),
}));

import HomePage, { generateMetadata } from "./page";

const profile = {
  id: 1,
  name: "Ada Lovelace",
  headline: "Engineer of analytical engines",
  bio: "",
  currentFocus: "",
  contactEmail: "ada@example.com",
  avatarMediaId: null,
  resumeMediaId: null,
  updatedAt: new Date(0),
};

const experience = {
  id: "e1",
  company: "Northwind Labs",
  companyUrl: null,
  logoMediaId: null,
  role: "Engineer",
  startDate: "2024-03-01",
  endDate: null,
  description: "Billing.",
};

async function renderHome() {
  return render(await HomePage());
}

afterEach(cleanup);

describe("Home page", () => {
  beforeEach(() => {
    repo.getProfile.mockReset().mockResolvedValue(profile);
    repo.listSocialLinks.mockReset().mockResolvedValue([
      {
        id: "l1",
        platform: "github",
        label: "GitHub",
        url: "https://github.com/ada",
        position: 0,
      },
    ]);
    repo.listExperiences.mockReset().mockResolvedValue([experience]);
    repo.listPublishedProjects.mockReset().mockResolvedValue([projectCard()]);
    repo.listCertificates.mockReset().mockResolvedValue([]);
    repo.findMediaById.mockReset().mockResolvedValue({});
    repo.githubUsername.mockReset().mockReturnValue("ada");
  });

  it("uses the Profile name as the whole title and the headline as the description", async () => {
    await expect(generateMetadata()).resolves.toMatchObject({
      title: { absolute: "Ada Lovelace" },
      description: "Engineer of analytical engines",
      alternates: { canonical: "https://example.com/" },
      openGraph: { url: "https://example.com/", title: "Ada Lovelace" },
    });
  });

  it("falls back to the site title and description before a Profile exists", async () => {
    repo.getProfile.mockResolvedValue(null);
    const meta = await generateMetadata();
    expect(meta.title).toEqual({ absolute: "Portfolio" });
    expect(meta.description).toBe("Projects, writing and experience.");
  });

  it("renders a calm coming-soon message before any Profile exists", async () => {
    repo.getProfile.mockResolvedValue(null);
    await renderHome();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Portfolio coming soon");
    expect(repo.listExperiences).not.toHaveBeenCalled();
  });

  it("shows the hero, social links, experience and featured Projects in spec order", async () => {
    await renderHome();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Ada Lovelace",
    ]);
    expect(screen.getByRole("link", { name: /GitHub/ }).getAttribute("href")).toBe(
      "https://github.com/ada",
    );
    const sections = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(sections).toEqual(["Experience", "Featured projects"]);
    expect(repo.listPublishedProjects).toHaveBeenCalledWith({ featuredOnly: true });
    expect(screen.getByRole("link", { name: /Ledgerline/ }).getAttribute("href")).toBe(
      "/projects/ledgerline",
    );
  });

  it("places the contribution graph between the social links and the Experience", async () => {
    const { container } = await renderHome();
    const order = [...container.querySelectorAll("[data-home-section]")].map((el) =>
      el.getAttribute("data-home-section"),
    );
    expect(order).toEqual(["hero", "contributions", "experience", "projects"]);
  });

  it("puts the introduction in one column, Experience and Projects in the other", async () => {
    const { container } = await renderHome();
    const sectionsIn = (column: string) =>
      [...container.querySelectorAll(`[data-home-column='${column}'] [data-home-section]`)].map(
        (el) => el.getAttribute("data-home-section"),
      );
    expect(sectionsIn("intro")).toEqual(["hero", "contributions"]);
    expect(sectionsIn("work")).toEqual(["experience", "projects"]);
  });

  it("keeps a long Experience list in a keyboard-scrollable area", async () => {
    await renderHome();
    const area = screen.getByRole("group", { name: "Experience" });
    expect(area.getAttribute("tabindex")).toBe("0");
    expect(area.classList.contains("lg:overflow-y-auto")).toBe(true);
    expect(area.textContent).toContain("Northwind Labs");
  });

  it("offers the résumé download under the headline", async () => {
    repo.getProfile.mockResolvedValue({ ...profile, resumeMediaId: "r1" });
    repo.findMediaById.mockResolvedValue({ r1: { id: "r1", kind: "file", variantWidths: [] } });
    const { container } = await renderHome();
    const link = screen.getByRole("link", { name: /Download résumé/ });
    expect(link.getAttribute("href")).toBe("https://cdn.example.com/media/r1/original");
    expect(container.querySelector("[data-home-section='hero'] header")?.contains(link)).toBe(true);
    expect(repo.findMediaById).toHaveBeenCalledWith(["r1"]);
  });

  it("hides the résumé download when there is none", async () => {
    await renderHome();
    expect(screen.queryByRole("link", { name: /résumé/i })).toBeNull();
  });

  it("shows certificates right below the contribution graph", async () => {
    repo.listCertificates.mockResolvedValue([
      {
        id: "c1",
        title: "Azure Fundamentals",
        media: { id: "m9", kind: "file" },
        iconSlug: null,
        iconMedia: null,
      },
    ]);
    const { container } = await renderHome();
    const order = [...container.querySelectorAll("[data-home-section]")].map((el) =>
      el.getAttribute("data-home-section"),
    );
    expect(order).toEqual(["hero", "contributions", "certificates", "experience", "projects"]);
    const link = screen.getByRole("link", { name: /Azure Fundamentals/ });
    expect(link.getAttribute("href")).toBe("https://cdn.example.com/media/m9/original");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.getByRole("list", { name: "Certificates" })).toBeTruthy();
  });

  it("stretches Experience to the height of the introduction column", async () => {
    const { container } = await renderHome();
    const section = container.querySelector("[data-home-section='experience']")!;
    const intro = container.querySelector("[data-home-column='intro']")!;
    expect(intro.className).toContain("lg:row-start-1");
    expect(section.className).toContain("lg:row-start-1");
    // Taken out of flow, so a long list can't make the row taller than the introduction.
    expect(section.firstElementChild!.className).toContain("lg:absolute");
    const area = screen.getByRole("group", { name: "Experience" });
    expect(area.className).toContain("lg:flex-1");
    expect(area.className).not.toContain("max-h-");
  });

  it("skips the contribution graph when no GitHub username is configured", async () => {
    repo.githubUsername.mockReturnValue(null);
    const { container } = await renderHome();
    expect(container.querySelector("[data-home-section='contributions']")).toBeNull();
  });

  it("takes no layout space when the contribution graph renders nothing", async () => {
    const { container } = await renderHome();
    const wrapper = container.querySelector("[data-home-section='contributions']");
    expect(wrapper?.classList.contains("empty:hidden")).toBe(true);
  });

  it("omits empty Experience and Project sections", async () => {
    repo.listExperiences.mockResolvedValue([]);
    repo.listPublishedProjects.mockResolvedValue([]);
    await renderHome();
    expect(screen.queryAllByRole("heading", { level: 2 })).toEqual([]);
  });

  it("uses the avatar Media with the Profile name as the alt fallback", async () => {
    repo.getProfile.mockResolvedValue({ ...profile, avatarMediaId: "m1" });
    repo.findMediaById.mockResolvedValue({
      m1: {
        id: "m1",
        kind: "image",
        variantWidths: [320],
        alt: "",
        width: 320,
        height: 320,
      },
    });
    await renderHome();
    expect(screen.getByRole("img", { name: "Ada Lovelace" })).toBeTruthy();
  });
});
