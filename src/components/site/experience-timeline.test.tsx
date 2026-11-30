// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Experience } from "@/features/experience/schema";
import type { Media } from "@/features/media/schema";

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));

import { ExperienceTimeline } from "./experience-timeline";

const experience = (overrides: Partial<Experience> = {}): Experience => ({
  id: "e1",
  company: "Northwind Labs",
  companyUrl: null,
  logoMediaId: null,
  role: "Senior Software Engineer",
  startDate: "2024-03-01",
  endDate: null,
  description: "Leads the billing platform team.",
  ...overrides,
});

const logo: Media = {
  id: "m1",
  kind: "image",
  key: "media/m1/original",
  contentType: "image/png",
  bytes: 1,
  width: 640,
  height: 640,
  variantWidths: [320, 640],
  alt: "",
  createdAt: new Date(),
  finalizedAt: new Date(),
};

const datesOf = (container: HTMLElement) => container.querySelector("time")!.parentElement!;

afterEach(cleanup);

describe("ExperienceTimeline", () => {
  it("shows 'Present' when endDate is null", () => {
    const { container } = render(<ExperienceTimeline experiences={[experience()]} logos={{}} />);
    const dates = datesOf(container);
    expect(dates.textContent).toBe("Mar 2024 – Present");
    expect(dates.querySelectorAll("time")[0]?.getAttribute("datetime")).toBe("2024-03");
  });

  it("shows the end month when endDate is set", () => {
    const { container } = render(
      <ExperienceTimeline
        experiences={[experience({ startDate: "2021-06-15", endDate: "2024-02-29" })]}
        logos={{}}
      />,
    );
    expect(datesOf(container).textContent).toBe("Jun 2021 – Feb 2024");
  });

  it("renders an ordered list with a heading per company and the role", () => {
    render(
      <ExperienceTimeline
        experiences={[experience(), experience({ id: "e2", company: "Brightpath" })]}
        logos={{}}
      />,
    );
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    expect(
      within(list)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(["Northwind Labs", "Brightpath"]);
    expect(screen.getAllByText("Senior Software Engineer")).toHaveLength(2);
  });

  it("links the company when it has a url, and shows its logo as a decorative image", () => {
    const { container } = render(
      <ExperienceTimeline
        experiences={[experience({ companyUrl: "https://northwind.dev", logoMediaId: "m1" })]}
        logos={{ m1: logo }}
      />,
    );
    const link = screen.getByRole("link", { name: /Northwind Labs/ });
    expect(link.getAttribute("href")).toBe("https://northwind.dev");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.textContent).toContain("(opens in new tab)");
    const img = container.querySelector("img");
    expect(img?.getAttribute("alt")).toBe("");
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/media/m1/640.webp");
  });

  it("falls back to the company's initial when there is no logo", () => {
    const { container } = render(<ExperienceTimeline experiences={[experience()]} logos={{}} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[aria-hidden='true']")?.textContent).toBe("N");
  });
});
