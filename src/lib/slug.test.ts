import { describe, expect, it } from "vitest";
import { isValidSlug, slugify, slugSchema } from "./slug";

describe("slugify", () => {
  it("lowercases, strips diacritics and collapses separators", () => {
    expect(slugify("Hello, Wörld!  Next.js 16")).toBe("hello-world-next-js-16");
  });

  it("trims leading and trailing separators", () => {
    expect(slugify("  --Hi there--  ")).toBe("hi-there");
  });

  it("returns an empty string when nothing usable remains", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("isValidSlug", () => {
  it("accepts well-formed slugs", () => {
    expect(isValidSlug("hello-world-2")).toBe(true);
  });

  it.each(["-bad-", "Bad", "a--b", "", "a b"])("rejects %j", (s) => {
    expect(isValidSlug(s)).toBe(false);
  });
});

describe("slugSchema", () => {
  it("parses valid slugs and rejects invalid ones", () => {
    expect(slugSchema.parse("ok-slug")).toBe("ok-slug");
    expect(slugSchema.safeParse("-bad-").success).toBe(false);
  });
});
