import { describe, expect, it } from "vitest";
import { formDataToPostInput } from "./form-data";

function build(entries: [string, string][]): FormData {
  const data = new FormData();
  for (const [key, value] of entries) data.append(key, value);
  return data;
}

describe("formDataToPostInput", () => {
  it("reads every field", () => {
    expect(
      formDataToPostInput(
        build([
          ["title", "T"],
          ["slug", "s"],
          ["excerpt", "e"],
          ["body", "# b"],
          ["coverMediaId", "m1"],
          ["publishedAt", "2024-03-09"],
        ]),
      ),
    ).toEqual({
      title: "T",
      slug: "s",
      excerpt: "e",
      body: "# b",
      coverMediaId: "m1",
      publishedAt: "2024-03-09",
    });
  });

  it("uses null for an empty cover and blank text for missing fields", () => {
    expect(formDataToPostInput(build([["coverMediaId", ""]]))).toEqual({
      title: "",
      slug: "",
      excerpt: "",
      body: "",
      coverMediaId: null,
      publishedAt: "",
    });
  });
});
