import { describe, expect, it } from "vitest";
import {
  missingPublishFields,
  postIdSchema,
  postInputSchema,
  postStatusSchema,
  postUpdateSchema,
} from "./schema";

const ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

function parse(input: Record<string, unknown>) {
  return postInputSchema.safeParse({ title: "Hello World", ...input });
}

function issuesAt(input: Record<string, unknown>, path: string): string[] {
  const result = parse(input);
  if (result.success) return [];
  return result.error.issues.filter((issue) => issue.path.join(".") === path).map((i) => i.message);
}

describe("postInputSchema", () => {
  it("accepts a title-only draft and fills the defaults", () => {
    const result = parse({});
    expect(result.success && result.data).toEqual({
      slug: "hello-world",
      title: "Hello World",
      excerpt: "",
      body: "",
      coverMediaId: null,
      publishedAt: null,
    });
  });

  it("requires a title of 1 to 120 characters after trimming", () => {
    expect(issuesAt({ title: "   " }, "title")).toEqual(["Title is required"]);
    expect(issuesAt({ title: "a".repeat(121) }, "title")).toHaveLength(1);
    expect(parse({ title: "a".repeat(120) }).success).toBe(true);
    expect(parse({ title: "  Hi  " })).toMatchObject({ data: { title: "Hi", slug: "hi" } });
  });

  it("limits the excerpt to 300 characters", () => {
    expect(issuesAt({ excerpt: "a".repeat(301) }, "excerpt")).toHaveLength(1);
    expect(parse({ excerpt: "a".repeat(300) }).success).toBe(true);
  });

  it("limits the body to 100,000 characters, the same cap as the preview", () => {
    expect(issuesAt({ body: "a".repeat(100_001) }, "body")).toHaveLength(1);
    expect(parse({ body: "a".repeat(100_000) }).success).toBe(true);
  });

  it("keeps the body exactly as written, including leading indentation", () => {
    const body = "    indented code\n\ntext  \n";
    expect(parse({ body })).toMatchObject({ data: { body } });
    expect(issuesAt({ body: " ".repeat(100_001) }, "body")).toHaveLength(1);
  });

  it("validates the cover media id", () => {
    expect(issuesAt({ coverMediaId: "nope" }, "coverMediaId")).toEqual(["Invalid media id"]);
    expect(parse({ coverMediaId: ID })).toMatchObject({ data: { coverMediaId: ID } });
    expect(parse({ coverMediaId: "" })).toMatchObject({ data: { coverMediaId: null } });
    expect(parse({ coverMediaId: null })).toMatchObject({ data: { coverMediaId: null } });
  });

  describe("slug", () => {
    it("defaults to the slugified title and keeps a valid explicit slug", () => {
      expect(parse({ slug: "" })).toMatchObject({ data: { slug: "hello-world" } });
      expect(parse({ slug: "  my-post " })).toMatchObject({ data: { slug: "my-post" } });
    });

    it("rejects a malformed slug and a title that yields none", () => {
      const message = "Enter a slug using a–z, 0–9 and hyphens";
      expect(issuesAt({ slug: "Bad Slug" }, "slug")).toEqual([message]);
      expect(issuesAt({ title: "日本語" }, "slug")).toEqual([message]);
      expect(parse({ title: "日本語", slug: "nihongo" }).success).toBe(true);
    });
  });

  describe("publishedAt", () => {
    it("stores a calendar day as noon UTC so every timezone shows the same day", () => {
      const result = parse({ publishedAt: "2024-03-09" });
      expect(result.success && result.data.publishedAt?.toISOString()).toBe(
        "2024-03-09T12:00:00.000Z",
      );
    });

    it("treats blank or missing as not supplied", () => {
      expect(parse({ publishedAt: "" })).toMatchObject({ data: { publishedAt: null } });
      expect(parse({ publishedAt: null })).toMatchObject({ data: { publishedAt: null } });
    });

    it("rejects anything that is not a real date", () => {
      const message = "Enter a valid publish date (YYYY-MM-DD)";
      for (const bad of ["2024-02-30", "2023-02-29", "09/03/2024", "2024-13-01", "tomorrow"]) {
        expect(issuesAt({ publishedAt: bad }, "publishedAt")).toEqual([message]);
      }
      expect(parse({ publishedAt: "2024-02-29" }).success).toBe(true);
    });
  });
});

describe("postUpdateSchema", () => {
  it("requires a valid id on top of the input rules", () => {
    expect(postUpdateSchema.safeParse({ title: "T", id: "nope" }).success).toBe(false);
    expect(postUpdateSchema.safeParse({ title: "T", id: ID })).toMatchObject({
      success: true,
      data: { id: ID, slug: "t" },
    });
  });
});

describe("postIdSchema and postStatusSchema", () => {
  it("accept only a uuid and the two statuses", () => {
    expect(postIdSchema.safeParse(ID).success).toBe(true);
    expect(postIdSchema.safeParse("1").success).toBe(false);
    expect(postStatusSchema.safeParse("published").success).toBe(true);
    expect(postStatusSchema.safeParse("archived").success).toBe(false);
  });
});

describe("missingPublishFields", () => {
  it("names every empty required field", () => {
    expect(missingPublishFields({ title: "T", excerpt: "E", body: "B" })).toEqual([]);
    expect(missingPublishFields({ title: "", excerpt: "", body: "" })).toEqual([
      "title",
      "excerpt",
      "body",
    ]);
    expect(missingPublishFields({ title: "T", excerpt: "  ", body: "B" })).toEqual(["excerpt"]);
  });
});
