// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { imageMedia, projectCard } from "@tests/site-fixtures";

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));

import { ProjectCard } from "./project-card";

afterEach(cleanup);

describe("ProjectCard", () => {
  it("links to /projects/<slug> and lists tech stack names", () => {
    render(<ProjectCard project={projectCard()} />);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/projects/ledgerline");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Ledgerline");
    expect(link.textContent).toContain("Self-hosted invoicing with Stripe sync");
    const stack = screen.getByRole("list", { name: "Tech stack" });
    expect([...stack.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
      "TypeScript",
      "PostgreSQL",
    ]);
  });

  it("uses the requested heading level", () => {
    render(<ProjectCard project={projectCard()} headingLevel={2} />);
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Ledgerline");
  });

  it("omits the stack list when the Project has no Skills", () => {
    render(<ProjectCard project={projectCard({ skills: [] })} />);
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("shows the thumbnail as a decorative image in the tile", () => {
    const { container } = render(
      <ProjectCard project={projectCard({ thumbnail: imageMedia() })} />,
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("alt")).toBe("");
    expect(img?.getAttribute("src")).toBe("https://cdn.example.com/media/m1/1280.webp");
  });

  it("falls back to the first Skill's icon, then to the title's initial", () => {
    const { container, rerender } = render(<ProjectCard project={projectCard()} />);
    expect(container.querySelector("svg path")).not.toBeNull();
    rerender(<ProjectCard project={projectCard({ skills: [] })} />);
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("[data-slot='tile']")?.textContent).toBe("L");
  });
});
