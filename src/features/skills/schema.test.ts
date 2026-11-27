import { describe, expect, it } from "vitest";
import { categoryInputSchema, skillInputSchema } from "./schema";

const CATEGORY_ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const MEDIA_ID = "7a1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";

const valid = { categoryId: CATEGORY_ID, name: "React" };

function errorPaths(input: unknown): string[] {
  const result = skillInputSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("categoryInputSchema", () => {
  it("trims the name and bounds it to 1-40 characters", () => {
    expect(categoryInputSchema.parse({ name: "  Frameworks " }).name).toBe("Frameworks");
    expect(categoryInputSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(categoryInputSchema.safeParse({ name: "x".repeat(41) }).success).toBe(false);
    expect(categoryInputSchema.safeParse({ name: "x".repeat(40) }).success).toBe(true);
  });
});

describe("skillInputSchema", () => {
  it("accepts a minimal skill and normalizes optional fields to null", () => {
    expect(skillInputSchema.parse(valid)).toEqual({
      ...valid,
      note: null,
      url: null,
      iconSlug: null,
      iconMediaId: null,
    });
  });

  it("turns blank optional strings into null", () => {
    const parsed = skillInputSchema.parse({ ...valid, note: " ", url: "", iconSlug: "" });
    expect(parsed).toMatchObject({ note: null, url: null, iconSlug: null });
  });

  it("bounds name to 1-60 and note to 120", () => {
    expect(errorPaths({ ...valid, name: "" })).toEqual(["name"]);
    expect(errorPaths({ ...valid, name: "x".repeat(61) })).toEqual(["name"]);
    expect(errorPaths({ ...valid, note: "x".repeat(121) })).toEqual(["note"]);
    expect(skillInputSchema.safeParse({ ...valid, note: "x".repeat(120) }).success).toBe(true);
  });

  it("requires a valid category id", () => {
    expect(errorPaths({ ...valid, categoryId: "nope" })).toEqual(["categoryId"]);
  });

  it("allows only https links", () => {
    expect(errorPaths({ ...valid, url: "http://example.com" })).toEqual(["url"]);
    expect(errorPaths({ ...valid, url: "javascript:alert(1)" })).toEqual(["url"]);
    expect(skillInputSchema.safeParse({ ...valid, url: "https://example.com" }).success).toBe(true);
  });

  it("accepts an icon slug or an icon image", () => {
    expect(skillInputSchema.safeParse({ ...valid, iconSlug: "react" }).success).toBe(true);
    expect(skillInputSchema.safeParse({ ...valid, iconMediaId: MEDIA_ID }).success).toBe(true);
  });

  it("rejects a skill with both iconSlug and iconMediaId", () => {
    expect(errorPaths({ ...valid, iconSlug: "react", iconMediaId: MEDIA_ID })).toEqual([
      "iconMediaId",
    ]);
  });
});
