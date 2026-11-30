// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { postCard, projectCard } from "@tests/site-fixtures";

const useLinkStatus = vi.hoisted(() => vi.fn());

vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));
vi.mock("next/link", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/link")>()),
  useLinkStatus,
}));

import { PostCard } from "./post-card";
import { ProjectCard } from "./project-card";

afterEach(cleanup);

describe.each([
  ["Project card", () => <ProjectCard project={projectCard()} />],
  ["Post card", () => <PostCard post={postCard()} />],
])("%s loading skeleton", (_, card) => {
  beforeEach(() => useLinkStatus.mockReset());

  it("shows nothing until the link is followed", () => {
    useLinkStatus.mockReturnValue({ pending: false });
    render(card());
    expect(screen.queryByRole("status")).toBeNull();
    expect(document.querySelector(".animate-pulse")).toBeNull();
  });

  it("covers the page with a skeleton while the detail page loads", () => {
    useLinkStatus.mockReturnValue({ pending: true });
    const { container } = render(card());
    expect(screen.getByRole("status").textContent).toBe("Loading page");
    expect(document.body.querySelector("[aria-hidden='true'] .animate-pulse")).toBeTruthy();
    expect(container.querySelector(".animate-pulse")).toBeNull();
  });
});
