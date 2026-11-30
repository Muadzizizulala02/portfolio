import { beforeEach, describe, expect, it, vi } from "vitest";

const envState = vi.hoisted(() => ({ siteUrl: "https://example.com" as string | Error }));

vi.mock("@/env", () => ({
  env: {
    get SITE_URL() {
      if (envState.siteUrl instanceof Error) throw envState.siteUrl;
      return envState.siteUrl;
    },
  },
}));

import {
  NOT_FOUND_METADATA,
  SITE_DESCRIPTION,
  absoluteUrl,
  pageMetadata,
  rootMetadata,
  safeSiteUrl,
  siteUrl,
} from "./seo";

beforeEach(() => {
  envState.siteUrl = "https://example.com";
});

describe("site URL", () => {
  it("strips a trailing slash", () => {
    envState.siteUrl = "https://example.com/";
    expect(siteUrl()).toBe("https://example.com");
  });

  it("keeps only the origin so a path in SITE_URL cannot leak into URLs", () => {
    envState.siteUrl = "https://example.com/portfolio/?x=1";
    expect(siteUrl()).toBe("https://example.com");
    expect(absoluteUrl("/blog")).toBe("https://example.com/blog");
  });

  it("builds absolute URLs from paths", () => {
    expect(absoluteUrl("/blog/x")).toBe("https://example.com/blog/x");
    expect(absoluteUrl("/")).toBe("https://example.com/");
  });

  it("safeSiteUrl returns null instead of throwing on a bad env", () => {
    envState.siteUrl = new Error("Missing or invalid environment variables: SITE_URL");
    expect(safeSiteUrl()).toBeNull();
    expect(absoluteUrl("/blog")).toBeNull();
    expect(() => siteUrl()).toThrow(/SITE_URL/);
  });
});

describe("pageMetadata", () => {
  it("sets title, description, canonical, openGraph and twitter with absolute URLs", () => {
    expect(pageMetadata({ title: "About", description: "Who I am", path: "/about" })).toEqual({
      title: "About",
      description: "Who I am",
      alternates: { canonical: "https://example.com/about" },
      openGraph: {
        type: "website",
        title: "About",
        description: "Who I am",
        url: "https://example.com/about",
      },
      twitter: { card: "summary_large_image", title: "About", description: "Who I am" },
    });
  });

  it("marks posts as articles with their publish time", () => {
    const meta = pageMetadata({
      title: "T",
      path: "/blog/t",
      publishedAt: new Date("2026-10-14T09:00:00Z"),
    });
    expect(meta.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-10-14T09:00:00.000Z",
    });
  });

  it("omits an empty description", () => {
    const meta = pageMetadata({ title: "T", description: "  ", path: "/t" });
    expect(meta).not.toHaveProperty("description");
    expect(meta.openGraph).not.toHaveProperty("description");
  });

  it("falls back to a relative canonical when the site URL is unavailable", () => {
    envState.siteUrl = new Error("bad");
    const meta = pageMetadata({ title: "T", path: "/t" });
    expect(meta.alternates).toEqual({ canonical: "/t" });
    expect(meta.openGraph).toMatchObject({ url: "/t" });
  });
});

describe("rootMetadata", () => {
  it("sets the metadata base, title template, siteName and default description", () => {
    const meta = rootMetadata("Ada Lovelace");
    expect(String(meta.metadataBase)).toBe("https://example.com/");
    expect(meta.title).toEqual({ default: "Ada Lovelace", template: "%s · Ada Lovelace" });
    expect(meta.description).toBe(SITE_DESCRIPTION);
    expect(meta.openGraph).toMatchObject({ siteName: "Ada Lovelace", type: "website" });
  });

  it("omits the metadata base instead of crashing when the env is invalid", () => {
    envState.siteUrl = new Error("bad");
    const meta = rootMetadata("Portfolio");
    expect(meta.metadataBase).toBeUndefined();
    expect(meta.title).toEqual({ default: "Portfolio", template: "%s · Portfolio" });
  });
});

describe("NOT_FOUND_METADATA", () => {
  it("keeps missing pages out of the index", () => {
    expect(NOT_FOUND_METADATA).toEqual({ title: "Not found", robots: { index: false } });
  });
});
