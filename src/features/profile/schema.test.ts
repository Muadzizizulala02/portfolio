import { describe, expect, it } from "vitest";
import {
  MAX_SOCIAL_LINKS,
  profileInputSchema,
  searchQuerySchema,
  socialLinksInputSchema,
} from "./schema";

const valid = {
  name: "Ada Lovelace",
  headline: "Engineer",
  bio: "Hello **world**",
  currentFocus: "",
  contactEmail: "ada@example.com",
};

const MEDIA_ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

type Failure = { success: boolean; error?: { issues: { path: PropertyKey[] }[] } };

function issuePaths(result: Failure): string[] {
  return result.error?.issues.map((issue) => issue.path.join(".")) ?? [];
}

describe("profileInputSchema", () => {
  it("accepts a valid profile and defaults media ids to null", () => {
    const parsed = profileInputSchema.parse(valid);
    expect(parsed.avatarMediaId).toBeNull();
    expect(parsed.resumeMediaId).toBeNull();
  });

  it("accepts uuids for media ids", () => {
    const parsed = profileInputSchema.parse({
      ...valid,
      avatarMediaId: MEDIA_ID,
      resumeMediaId: MEDIA_ID,
    });
    expect(parsed.avatarMediaId).toBe(MEDIA_ID);
  });

  it("rejects a non-email contactEmail", () => {
    const result = profileInputSchema.safeParse({ ...valid, contactEmail: "not-an-email" });
    expect(issuePaths(result)).toEqual(["contactEmail"]);
  });

  it("trims and requires name and headline", () => {
    const result = profileInputSchema.safeParse({ ...valid, name: "  ", headline: "" });
    expect(issuePaths(result).sort()).toEqual(["headline", "name"]);
  });

  it("allows an empty bio", () => {
    expect(profileInputSchema.parse({ ...valid, bio: "   " }).bio).toBe("");
  });

  it("enforces length limits", () => {
    const tooLong = (field: string, length: number) =>
      profileInputSchema.safeParse({ ...valid, [field]: "x".repeat(length) }).success;
    expect(tooLong("name", 101)).toBe(false);
    expect(tooLong("headline", 161)).toBe(false);
    expect(tooLong("bio", 10_001)).toBe(false);
    expect(tooLong("currentFocus", 2_001)).toBe(false);
    expect(tooLong("bio", 10_000)).toBe(true);
  });

  it("rejects a malformed media id", () => {
    expect(profileInputSchema.safeParse({ ...valid, avatarMediaId: "nope" }).success).toBe(false);
  });
});

describe("socialLinksInputSchema", () => {
  const link = { platform: "github", label: "GitHub", url: "https://github.com/ada" };

  it("accepts https links", () => {
    expect(socialLinksInputSchema.safeParse([link]).success).toBe(true);
  });

  it.each([
    "http://github.com/ada",
    "javascript:alert(1)",
    "ftp://x.com",
    "github.com/ada",
    "data:text/html,x",
  ])("rejects the non-https url %s", (url) => {
    const result = socialLinksInputSchema.safeParse([{ ...link, url }]);
    expect(issuePaths(result)).toEqual(["0.url"]);
  });

  it("requires a platform and label within limits", () => {
    const result = socialLinksInputSchema.safeParse([
      { ...link, platform: "", label: "x".repeat(51) },
    ]);
    expect(issuePaths(result).sort()).toEqual(["0.label", "0.platform"]);
  });

  it("allows at most the maximum number of links", () => {
    const many = Array.from({ length: MAX_SOCIAL_LINKS + 1 }, () => link);
    expect(socialLinksInputSchema.safeParse(many).success).toBe(false);
    expect(socialLinksInputSchema.safeParse(many.slice(1)).success).toBe(true);
  });
});

describe("searchQuerySchema", () => {
  it("trims the query", () => {
    expect(searchQuerySchema.parse("  git ")).toBe("git");
  });

  it("rejects queries over 50 characters", () => {
    expect(searchQuerySchema.safeParse("x".repeat(51)).success).toBe(false);
  });
});
