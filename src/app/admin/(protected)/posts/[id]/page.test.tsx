import { beforeEach, describe, expect, it, vi } from "vitest";

const requireOwner = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() => vi.fn());
const getPostForEdit = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));
vi.mock("@/features/posts/repository", () => ({ getPostForEdit }));
vi.mock("@/features/posts/components/post-form", () => ({ PostForm: () => null }));
vi.mock("@/features/posts/components/post-status-actions", () => ({
  PostStatusActions: () => null,
}));

import AdminEditPostPage from "./page";

const ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";
const NOT_FOUND = new Error("NEXT_HTTP_ERROR_FALLBACK;404");

const edit = { post: { id: ID, title: "Hello", status: "draft" }, cover: null };

const render = (id: string) => AdminEditPostPage({ params: Promise.resolve({ id }) });

describe("admin edit post page", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    notFound.mockReset().mockImplementation(() => {
      throw NOT_FOUND;
    });
    getPostForEdit.mockReset().mockResolvedValue(edit);
  });

  it("checks the Owner before loading any data", async () => {
    await render(ID);
    expect(requireOwner).toHaveBeenCalledTimes(1);
    expect(requireOwner.mock.invocationCallOrder[0]!).toBeLessThan(
      getPostForEdit.mock.invocationCallOrder[0]!,
    );
  });

  it("loads nothing for a non-Owner", async () => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    await expect(render(ID)).rejects.toThrow("NEXT_REDIRECT");
    expect(getPostForEdit).not.toHaveBeenCalled();
  });

  it("calls notFound for an id that is not a uuid, without touching the database", async () => {
    await expect(render("not-a-uuid")).rejects.toBe(NOT_FOUND);
    expect(notFound).toHaveBeenCalledTimes(1);
    expect(getPostForEdit).not.toHaveBeenCalled();
  });

  it("calls notFound for an unknown post", async () => {
    getPostForEdit.mockResolvedValue(null);
    await expect(render(ID)).rejects.toBe(NOT_FOUND);
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("renders the edit page for a known post", async () => {
    const page = await render(ID);
    expect(page).toBeTruthy();
    expect(getPostForEdit).toHaveBeenCalledWith(ID);
    expect(notFound).not.toHaveBeenCalled();
  });
});
