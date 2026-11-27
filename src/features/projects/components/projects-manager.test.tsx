// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectCard } from "../schema";

const reorderProjects = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ reorderProjects, createProject: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { ProjectsManager } from "./projects-manager";

const card = (id: string, title: string, over: Partial<ProjectCard> = {}): ProjectCard => ({
  id,
  slug: title.toLowerCase(),
  title,
  tagline: `${title} tagline`,
  thumbnail: null,
  featured: false,
  status: "draft",
  skills: [],
  ...over,
});

const projects = [
  card("a", "Alpha", { status: "published", featured: true }),
  card("b", "Beta"),
  card("c", "Gamma", { tagline: "" }),
];

const titles = () =>
  screen.getAllByRole("link", { name: /Alpha|Beta|Gamma/ }).map((link) => link.textContent);

describe("ProjectsManager", () => {
  beforeEach(() => {
    reorderProjects.mockReset().mockResolvedValue({ success: true, data: undefined });
  });

  afterEach(cleanup);

  it("lists projects with links, status and featured badges", () => {
    render(<ProjectsManager projects={projects} />);
    expect(titles()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(screen.getByRole("link", { name: "Alpha" }).getAttribute("href")).toBe(
      "/admin/projects/a",
    );
    const alpha = screen.getByRole("link", { name: "Alpha" }).closest("li")!;
    expect(within(alpha).getByText("Published")).toBeTruthy();
    expect(within(alpha).getByText("Featured")).toBeTruthy();
    const beta = screen.getByRole("link", { name: "Beta" }).closest("li")!;
    expect(within(beta).getByText("Draft")).toBeTruthy();
    expect(within(beta).queryByText("Featured")).toBeNull();
  });

  it("offers the new project form", () => {
    render(<ProjectsManager projects={projects} />);
    expect(screen.getByRole("button", { name: "Create draft" })).toBeTruthy();
  });

  it("shows an empty state", () => {
    render(<ProjectsManager projects={[]} />);
    expect(screen.getByText("No projects yet")).toBeTruthy();
  });

  it("reorders optimistically and saves the new order", async () => {
    render(<ProjectsManager projects={projects} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Move Alpha down" }));
    });
    expect(titles()).toEqual(["Beta", "Alpha", "Gamma"]);
    expect(reorderProjects).toHaveBeenCalledWith(["b", "a", "c"]);
  });

  it("reverts and shows the message when the save fails", async () => {
    reorderProjects.mockResolvedValue({
      success: false,
      error: "The list changed. Reload the page and try again.",
    });
    render(<ProjectsManager projects={projects} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Move Alpha down" }));
    });
    expect(titles()).toEqual(["Alpha", "Beta", "Gamma"]);
    expect(screen.getByRole("alert").textContent).toContain("The list changed");
  });
});
