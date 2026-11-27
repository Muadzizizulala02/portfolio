import { beforeEach, describe, expect, it, vi } from "vitest";

const requireOwner = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/owner", () => ({ requireOwner }));

import { searchIconsAction } from "./search-icons";

describe("searchIconsAction", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
  });

  it("rejects a non-owner", async () => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    await expect(searchIconsAction("git")).rejects.toThrow("NEXT_REDIRECT");
  });

  it("returns matching icons", async () => {
    const result = await searchIconsAction("github");
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.map((icon) => icon.slug)).toContain("github");
  });

  it("trims the query", async () => {
    const result = await searchIconsAction("  github ");
    expect(result.success && result.data.length > 0).toBe(true);
  });

  it("rejects an over-long query", async () => {
    const result = await searchIconsAction("x".repeat(51));
    expect(result.success).toBe(false);
  });

  it("returns nothing for a blank query", async () => {
    await expect(searchIconsAction("   ")).resolves.toEqual({ success: true, data: [] });
  });
});
