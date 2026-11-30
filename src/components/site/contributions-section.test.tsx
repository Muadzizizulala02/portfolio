// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const getContributionCalendar = vi.hoisted(() => vi.fn());

vi.mock("@/features/github/contributions", () => ({ getContributionCalendar }));
vi.mock("@/features/github/components/contribution-graph", () => ({
  ContributionGraph: ({ username }: { username: string }) => (
    <svg role="img" aria-label={`graph for ${username}`} />
  ),
}));

import { ContributionsFallback, ContributionsSection } from "./contributions-section";

afterEach(cleanup);

async function renderSection(username = "ada") {
  return render(await ContributionsSection({ username }));
}

describe("ContributionsSection", () => {
  it("renders a labelled section with the graph when GitHub returns a calendar", async () => {
    getContributionCalendar.mockResolvedValue({ total: 3, weeks: [] });
    await renderSection();
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("GitHub activity");
    expect(screen.getByRole("img", { name: "graph for ada" })).toBeTruthy();
    expect(getContributionCalendar).toHaveBeenCalledWith("ada");
  });

  it("renders nothing when GitHub has no data, so there is no empty heading", async () => {
    getContributionCalendar.mockResolvedValue(null);
    const { container } = await renderSection();
    expect(container.firstChild).toBeNull();
  });

  it("has a quiet, graph-sized fallback that is hidden from assistive tech", () => {
    const { container } = render(<ContributionsFallback />);
    const placeholder = container.querySelector("[aria-hidden='true']");
    expect(placeholder?.className).toContain("aspect-[686/88]");
    expect(container.textContent).toBe("");
  });
});
