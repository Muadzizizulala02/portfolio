// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RepoStats } from "../repo-stats";
import { getRepoStats } from "../repo-stats";
import { RepoStatsBadge } from "./repo-stats-badge";

vi.mock("../repo-stats", () => ({ getRepoStats: vi.fn() }));

const stats: RepoStats = {
  stars: 1234,
  language: "TypeScript",
  pushedAt: new Date("2025-03-12T23:30:00Z"),
  url: "https://github.com/octo/hello",
};

async function renderBadge(value: RepoStats | null, repo = "octo/hello") {
  vi.mocked(getRepoStats).mockResolvedValue(value);
  return render(await RepoStatsBadge({ repo }));
}

describe("RepoStatsBadge", () => {
  afterEach(cleanup);

  it("renders nothing when the stats are null", async () => {
    const { container } = await renderBadge(null);

    expect(container.firstChild).toBeNull();
  });

  it("links to the repo with noopener noreferrer", async () => {
    await renderBadge(stats);

    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("https://github.com/octo/hello");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.lastElementChild?.className).toBe("sr-only");
    expect(link.lastElementChild?.textContent).toBe(" (opens in new tab)");
    expect(getRepoStats).toHaveBeenCalledWith("octo/hello");
  });

  it("shows compact stars, the language and the UTC update date", async () => {
    await renderBadge(stats);

    const text = screen.getByRole("link").textContent ?? "";
    expect(text).toContain("1.2k");
    expect(text).toContain("TypeScript");
    expect(text).toContain("Updated 12 Mar 2025");
    expect(screen.getByText("Updated 12 Mar 2025").closest("time")?.getAttribute("datetime")).toBe(
      "2025-03-12T23:30:00.000Z",
    );
  });

  it("omits the language when there is none", async () => {
    await renderBadge({ ...stats, language: null });

    expect(screen.getByRole("link").textContent).not.toContain("TypeScript");
  });

  it.each([
    [0, "0"],
    [999, "999"],
    [1000, "1k"],
    [1234, "1.2k"],
    [15_300, "15.3k"],
    [999_999, "999.9k"],
    [1_200_000, "1.2m"],
  ])("formats %i stars as %s", async (count, label) => {
    await renderBadge({ ...stats, stars: count });

    expect(screen.getByTestId("repo-stars").textContent).toBe(label);
  });
});
