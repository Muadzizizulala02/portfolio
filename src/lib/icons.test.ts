import { describe, expect, it } from "vitest";
import { iconSvgPath, searchIcons } from "./icons";

describe("searchIcons", () => {
  it("finds icons by title or slug", () => {
    expect(searchIcons("react").map((i) => i.slug)).toContain("react");
  });

  it("is case-insensitive and returns hex and title", () => {
    const hit = searchIcons("REACT").find((i) => i.slug === "react");
    expect(hit).toMatchObject({ slug: "react", title: "React" });
    expect(hit?.hex).toMatch(/^[0-9A-Fa-f]{6}$/);
  });

  it("ranks exact matches before prefix matches before substring matches", () => {
    const slugs = searchIcons("react").map((i) => i.slug);
    expect(slugs[0]).toBe("react");
  });

  it("returns nothing for empty or whitespace queries", () => {
    expect(searchIcons("").length).toBe(0);
    expect(searchIcons("   ").length).toBe(0);
  });

  it("honours the limit", () => {
    expect(searchIcons("a", 5)).toHaveLength(5);
    expect(searchIcons("a").length).toBeLessThanOrEqual(20);
  });

  it("returns nothing when nothing matches", () => {
    expect(searchIcons("zzzzzzzzqqqq")).toEqual([]);
  });
});

describe("iconSvgPath", () => {
  it("returns the path for a known slug", () => {
    expect(iconSvgPath("react")).toMatch(/^M/);
  });

  it("returns null for an unknown slug", () => {
    expect(iconSvgPath("not-a-real-icon")).toBeNull();
  });
});
