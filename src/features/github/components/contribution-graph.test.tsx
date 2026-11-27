// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getContributionCalendar } from "../contributions";
import type { ContributionCalendar } from "../contributions";
import { ContributionGraph } from "./contribution-graph";

vi.mock("../contributions", () => ({ getContributionCalendar: vi.fn() }));

const calendar: ContributionCalendar = {
  total: 1234,
  weeks: [
    [
      { date: "2025-03-09", count: 0, level: 0 },
      { date: "2025-03-10", count: 1, level: 1 },
    ],
    [
      { date: "2025-03-16", count: 9, level: 4 },
      { date: "2025-03-17", count: 3, level: 2 },
    ],
  ],
};

async function renderGraph(value: ContributionCalendar | null) {
  vi.mocked(getContributionCalendar).mockResolvedValue(value);
  return render(await ContributionGraph({ username: "octo" }));
}

describe("ContributionGraph", () => {
  afterEach(cleanup);

  it("renders nothing when data is null", async () => {
    const { container } = await renderGraph(null);

    expect(container.firstChild).toBeNull();
    expect(getContributionCalendar).toHaveBeenCalledWith("octo");
  });

  it("is an image labelled with the formatted yearly total", async () => {
    const { container } = await renderGraph(calendar);

    const graph = container.querySelector("[role='img']");
    expect(graph?.getAttribute("aria-label")).toBe("1,234 contributions in the last year");
  });

  it("uses the singular for exactly one contribution", async () => {
    const { container } = await renderGraph({ ...calendar, total: 1 });

    expect(container.querySelector("[role='img']")?.getAttribute("aria-label")).toBe(
      "1 contribution in the last year",
    );
  });

  it("renders one cell per day with its level in data-level and a title", async () => {
    const { container } = await renderGraph(calendar);

    const cells = [...container.querySelectorAll("[data-level]")];
    expect(cells.map((cell) => cell.getAttribute("data-level"))).toEqual(["0", "1", "4", "2"]);
    expect(cells.map((cell) => cell.querySelector("title")?.textContent)).toEqual([
      "No contributions on 9 Mar 2025",
      "1 contribution on 10 Mar 2025",
      "9 contributions on 16 Mar 2025",
      "3 contributions on 17 Mar 2025",
    ]);
  });

  it("positions cells by week column and weekday row without a hard-coded palette", async () => {
    const { container } = await renderGraph(calendar);

    const cells = [...container.querySelectorAll("[data-level]")];
    const positions = cells.map((cell) => [cell.getAttribute("x"), cell.getAttribute("y")]);
    expect(positions[0]).toEqual(["0", "0"]);
    expect(positions[1]).toEqual(["0", "13"]);
    expect(positions[2]).toEqual(["13", "0"]);
    expect(container.innerHTML).not.toMatch(/fill="#|style=/);
  });
});
