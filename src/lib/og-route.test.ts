import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const loadOwnerName = vi.hoisted(() => vi.fn());
vi.mock("@/features/profile/owner-name", () => ({ loadOwnerName }));

import { OG_CACHE_PUBLISHED, serveOgImage } from "./og-route";

const cacheOf = (response: Response) => response.headers.get("cache-control");

describe("serveOgImage", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    loadOwnerName.mockReset().mockResolvedValue("Ada");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("caches a published card briefly instead of for a year", async () => {
    const response = await serveOgImage("a", async () => ({ title: "T", subtitle: "S" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(cacheOf(response)).toBe(OG_CACHE_PUBLISHED);
    expect(OG_CACHE_PUBLISHED).toBe("public, max-age=0, s-maxage=600, stale-while-revalidate=60");
  });

  it("serves the generic card uncached when the lookup fails", async () => {
    const response = await serveOgImage("a", async () => {
      throw new Error("db down");
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(cacheOf(response)).toBe("no-store");
  });

  it("answers 404, uncached and without a card, for a draft or unknown slug", async () => {
    const response = await serveOgImage("draft", async () => null);
    expect(response.status).toBe(404);
    expect(cacheOf(response)).toBe("no-store");
    expect(await response.text()).toBe("Not found");
    expect(loadOwnerName).not.toHaveBeenCalled();
  });

  it("answers 404 for an invalid slug without looking anything up", async () => {
    const lookup = vi.fn();
    const response = await serveOgImage("BAD Slug!", lookup);
    expect(response.status).toBe(404);
    expect(lookup).not.toHaveBeenCalled();
  });
});
