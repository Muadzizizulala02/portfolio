import { describe, expect, it, vi } from "vitest";

vi.mock("@/env", () => ({ env: { SITE_URL: "https://example.com/" } }));

import robots, { dynamic } from "./robots";

describe("robots", () => {
  it("is rendered per request so it never needs the env at build time", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("allows the site, blocks admin and api, and points at the absolute sitemap", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] },
      sitemap: "https://example.com/sitemap.xml",
    });
  });
});
