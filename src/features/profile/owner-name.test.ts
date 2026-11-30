import { beforeEach, describe, expect, it, vi } from "vitest";

const getProfile = vi.hoisted(() => vi.fn());

vi.mock("./repository", () => ({ getProfile }));

import { FALLBACK_OWNER_NAME, loadOwnerName } from "./owner-name";

describe("loadOwnerName", () => {
  beforeEach(() => {
    getProfile.mockReset();
  });

  it("uses the Profile name", async () => {
    getProfile.mockResolvedValue({ name: "Ada Lovelace" });
    await expect(loadOwnerName()).resolves.toBe("Ada Lovelace");
  });

  it("falls back to 'Portfolio' before a Profile exists", async () => {
    getProfile.mockResolvedValue(null);
    await expect(loadOwnerName()).resolves.toBe(FALLBACK_OWNER_NAME);
    expect(FALLBACK_OWNER_NAME).toBe("Portfolio");
  });

  it("falls back to 'Portfolio' when the read fails", async () => {
    getProfile.mockImplementation(async () => {
      throw new Error("connect ECONNREFUSED");
    });
    await expect(loadOwnerName()).resolves.toBe(FALLBACK_OWNER_NAME);
  });
});
