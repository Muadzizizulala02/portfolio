import { describe, expect, it } from "vitest";
import { formDataToProfileInput } from "./form-data";

function formOf(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
}

describe("formDataToProfileInput", () => {
  it("maps fields and turns empty media ids into null", () => {
    const input = formDataToProfileInput(
      formOf({
        name: "Ada",
        headline: "Eng",
        bio: "Bio",
        currentFocus: "",
        contactEmail: "a@b.co",
        avatarMediaId: "",
        resumeMediaId: "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11",
      }),
    );
    expect(input).toEqual({
      name: "Ada",
      headline: "Eng",
      bio: "Bio",
      currentFocus: "",
      contactEmail: "a@b.co",
      avatarMediaId: null,
      resumeMediaId: "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11",
    });
  });

  it("treats missing fields as empty strings", () => {
    const input = formDataToProfileInput(new FormData());
    expect(input.name).toBe("");
    expect(input.avatarMediaId).toBeNull();
  });

  it("ignores uploaded files in text fields", () => {
    const data = new FormData();
    data.set("name", new File(["x"], "x.txt"));
    expect(formDataToProfileInput(data).name).toBe("");
  });
});
