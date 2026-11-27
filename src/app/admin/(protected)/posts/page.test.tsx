import { beforeEach, describe, expect, it, vi } from "vitest";

const requireOwner = vi.hoisted(() => vi.fn());
const listAllPosts = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("@/features/posts/repository", () => ({ listAllPosts }));
vi.mock("@/features/posts/components/posts-manager", () => ({ PostsManager: () => null }));

import AdminPostsPage from "./page";

describe("admin posts page", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    listAllPosts.mockReset().mockResolvedValue([]);
  });

  it("checks the Owner before listing posts, drafts included", async () => {
    await AdminPostsPage();
    expect(requireOwner).toHaveBeenCalledTimes(1);
    expect(requireOwner.mock.invocationCallOrder[0]!).toBeLessThan(
      listAllPosts.mock.invocationCallOrder[0]!,
    );
  });

  it("lists nothing for a non-Owner", async () => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    await expect(AdminPostsPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(listAllPosts).not.toHaveBeenCalled();
  });
});
