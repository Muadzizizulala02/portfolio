// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PostSummary } from "../schema";

vi.mock("../actions", () => ({ createPost: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { PostsManager } from "./posts-manager";

const summary = (id: string, title: string, over: Partial<PostSummary> = {}): PostSummary => ({
  id,
  slug: title.toLowerCase(),
  title,
  status: "draft",
  publishedAt: null,
  updatedAt: new Date("2024-01-01T00:00:00Z"),
  ...over,
});

const posts = [
  summary("a", "Alpha", {
    status: "published",
    publishedAt: new Date("2024-03-09T23:30:00Z"),
  }),
  summary("b", "Beta"),
];

describe("PostsManager", () => {
  afterEach(cleanup);

  it("lists posts with links and status badges, drafts included", () => {
    render(<PostsManager posts={posts} />);
    const links = screen.getAllByRole("link", { name: /Alpha|Beta/ });
    expect(links.map((link) => link.textContent)).toEqual(["Alpha", "Beta"]);
    expect(links[0]!.getAttribute("href")).toBe("/admin/posts/a");
    const alpha = links[0]!.closest("li")!;
    expect(within(alpha).getByText("Published")).toBeTruthy();
    const beta = links[1]!.closest("li")!;
    expect(within(beta).getByText("Draft")).toBeTruthy();
  });

  it("shows the publish date in UTC and nothing for a draft", () => {
    render(<PostsManager posts={posts} />);
    const alpha = screen.getByRole("link", { name: "Alpha" }).closest("li")!;
    expect(within(alpha).getByText("9 Mar 2024")).toBeTruthy();
    const beta = screen.getByRole("link", { name: "Beta" }).closest("li")!;
    expect(within(beta).queryByText(/20\d\d/)).toBeNull();
  });

  it("offers the new post form", () => {
    render(<PostsManager posts={posts} />);
    expect(screen.getByRole("button", { name: "Create draft" })).toBeTruthy();
  });

  it("shows an empty state", () => {
    render(<PostsManager posts={[]} />);
    expect(screen.getByText("No posts yet")).toBeTruthy();
  });
});
