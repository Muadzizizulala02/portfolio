import { describe, expect, it } from "vitest";
import { formDataToProjectInput } from "./form-data";

function build(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

describe("formDataToProjectInput", () => {
  it("reads every text field and treats a missing checkbox as false", () => {
    const input = formDataToProjectInput(
      build([
        ["title", "T"],
        ["slug", "s"],
        ["tagline", "tag"],
        ["body", "# b"],
        ["githubRepo", "a/b"],
        ["liveUrl", "https://x.dev"],
        ["demoVideoUrl", "https://youtu.be/dQw4w9WgXcQ"],
        ["thumbnailMediaId", "m1"],
      ]),
    );
    expect(input).toEqual({
      title: "T",
      slug: "s",
      tagline: "tag",
      body: "# b",
      githubRepo: "a/b",
      liveUrl: "https://x.dev",
      demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
      demoVideoMediaId: null,
      thumbnailMediaId: "m1",
      featured: false,
      skillIds: [],
      screenshots: [],
    });
  });

  it("uses null for an empty thumbnail and reads the featured checkbox", () => {
    const input = formDataToProjectInput(
      build([
        ["thumbnailMediaId", ""],
        ["featured", "on"],
      ]),
    );
    expect(input.thumbnailMediaId).toBeNull();
    expect(input.featured).toBe(true);
  });

  it("collects the selected skills and pairs screenshots with their captions in order", () => {
    const input = formDataToProjectInput(
      build([
        ["skillIds", "s1"],
        ["skillIds", "s2"],
        ["screenshotMediaId", "m1"],
        ["screenshotCaption", "first"],
        ["screenshotMediaId", "m2"],
        ["screenshotCaption", ""],
      ]),
    );
    expect(input.skillIds).toEqual(["s1", "s2"]);
    expect(input.screenshots).toEqual([
      { mediaId: "m1", caption: "first" },
      { mediaId: "m2", caption: "" },
    ]);
  });

  it("defaults a missing caption to empty", () => {
    const input = formDataToProjectInput(build([["screenshotMediaId", "m1"]]));
    expect(input.screenshots).toEqual([{ mediaId: "m1", caption: "" }]);
  });
});
