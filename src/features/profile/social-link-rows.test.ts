import { describe, expect, it } from "vitest";
import { remapRowErrors } from "./social-link-rows";

const rows = (ids: string[]) =>
  ids.map((id) => ({ id, platform: "github", label: id, url: "https://x.com" }));

describe("remapRowErrors", () => {
  it("re-keys row errors to the rows' current positions", () => {
    const errors = { "links.1.url": ["Bad"], "links.0.label": ["Req"] };
    expect(remapRowErrors(errors, rows(["a", "b"]), rows(["b", "a"]))).toEqual({
      "links.0.url": ["Bad"],
      "links.1.label": ["Req"],
    });
  });

  it("drops errors for rows that no longer exist", () => {
    expect(remapRowErrors({ "links.1.url": ["Bad"] }, rows(["a", "b"]), rows(["a"]))).toEqual({});
  });

  it("keeps errors that are not row-specific", () => {
    expect(remapRowErrors({ links: ["Too many"] }, rows(["a"]), rows(["a"]))).toEqual({
      links: ["Too many"],
    });
  });

  it("drops errors that refer to a row index nobody submitted", () => {
    expect(remapRowErrors({ "links.5.url": ["Bad"] }, rows(["a"]), rows(["a"]))).toEqual({});
  });
});
