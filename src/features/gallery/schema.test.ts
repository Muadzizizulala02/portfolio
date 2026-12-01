import { describe, expect, it } from "vitest";
import { galleryLinkSchema, galleryUpdateSchema } from "./schema";

const ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

const firstMessage = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message;

describe("galleryLinkSchema", () => {
  it("accepts a supported link, trimming it and defaulting the caption", () => {
    const parsed = galleryLinkSchema.parse({ url: " https://youtu.be/dQw4w9WgXcQ " });
    expect(parsed.url).toBe("https://youtu.be/dQw4w9WgXcQ");
    expect(parsed.caption).toBe("");
  });

  it("rejects any other link", () => {
    const result = galleryLinkSchema.safeParse({ url: "https://example.com/a.mp4" });
    expect(firstMessage(result)).toBe("Use a YouTube, Vimeo or Loom link");
  });
});

describe("galleryUpdateSchema", () => {
  const input = { id: ID, caption: "", date: "2026-02-28", albumId: null };

  it("rejects a date that does not exist", () => {
    const result = galleryUpdateSchema.safeParse({ ...input, date: "2026-02-30" });
    expect(firstMessage(result)).toBe("Enter a valid date");
  });

  it("limits the caption to 300 characters", () => {
    const withCaption = (length: number) =>
      galleryUpdateSchema.safeParse({ ...input, caption: "a".repeat(length) });
    expect(withCaption(300).success).toBe(true);
    expect(firstMessage(withCaption(301))).toBe("Caption is limited to 300 characters");
  });
});
