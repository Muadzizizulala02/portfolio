import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() =>
  vi.fn((path: string): never => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
);

vi.mock("@/lib/auth/config", () => ({ auth }));
vi.mock("next/navigation", () => ({ redirect }));

import { requireOwner } from "./owner";

const OWNER_ID = "12345";

const validEnv: Record<string, string> = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  AUTH_SECRET: "secret",
  AUTH_GITHUB_ID: "id",
  AUTH_GITHUB_SECRET: "gh-secret",
  OWNER_GITHUB_ID: OWNER_ID,
  S3_ENDPOINT: "http://localhost:9000",
  S3_ACCESS_KEY_ID: "k",
  S3_SECRET_ACCESS_KEY: "s",
  S3_BUCKET: "b",
  PUBLIC_MEDIA_BASE_URL: "http://localhost:9000/b",
  GITHUB_TOKEN: "t",
  GITHUB_USERNAME: "u",
  SITE_URL: "http://localhost:3000",
};

describe("requireOwner", () => {
  beforeEach(() => {
    vi.resetModules();
    for (const [key, value] of Object.entries(validEnv)) vi.stubEnv(key, value);
    auth.mockReset();
    redirect.mockClear();
  });

  async function load() {
    return (await import("./owner")).requireOwner;
  }

  it("redirects to sign-in when there is no session", async () => {
    auth.mockResolvedValue(null);
    await expect(requireOwner()).rejects.toThrow("NEXT_REDIRECT:/admin/sign-in");
    expect(redirect).toHaveBeenCalledWith("/admin/sign-in");
  });

  it("redirects when the session has no user", async () => {
    auth.mockResolvedValue({ expires: "x" });
    await expect(requireOwner()).rejects.toThrow("NEXT_REDIRECT:/admin/sign-in");
  });

  it("redirects when the session belongs to a non-owner", async () => {
    auth.mockResolvedValue({ user: { githubId: "99", name: "Eve" }, expires: "x" });
    await expect(requireOwner()).rejects.toThrow("NEXT_REDIRECT:/admin/sign-in");
    expect(redirect).toHaveBeenCalledWith("/admin/sign-in");
  });

  it("redirects when a session has no github id", async () => {
    auth.mockResolvedValue({ user: { name: "Eve" }, expires: "x" });
    await expect(requireOwner()).rejects.toThrow("NEXT_REDIRECT:/admin/sign-in");
  });

  it("returns the owner session for the owner", async () => {
    auth.mockResolvedValue({
      user: { githubId: OWNER_ID, name: "Owner", image: "https://img/x.png" },
      expires: "x",
    });
    await expect(requireOwner()).resolves.toEqual({
      githubId: OWNER_ID,
      name: "Owner",
      image: "https://img/x.png",
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("falls back to a default name and omits a missing image", async () => {
    auth.mockResolvedValue({ user: { githubId: OWNER_ID, name: null, image: null }, expires: "x" });
    const owner = await requireOwner();
    expect(owner.githubId).toBe(OWNER_ID);
    expect(owner.name).toBe("Owner");
    expect(owner.image).toBeUndefined();
  });

  it("re-checks the live owner id, so a changed OWNER_GITHUB_ID revokes old sessions", async () => {
    vi.stubEnv("OWNER_GITHUB_ID", "777");
    const fresh = await load();
    auth.mockResolvedValue({ user: { githubId: OWNER_ID, name: "Owner" }, expires: "x" });
    await expect(fresh()).rejects.toThrow("NEXT_REDIRECT:/admin/sign-in");
  });

  it("fails closed when the environment is invalid", async () => {
    vi.stubEnv("OWNER_GITHUB_ID", "");
    const fresh = await load();
    auth.mockResolvedValue({ user: { githubId: OWNER_ID, name: "Owner" }, expires: "x" });
    await expect(fresh()).rejects.toThrow();
    expect(redirect).not.toHaveBeenCalled();
  });
});
