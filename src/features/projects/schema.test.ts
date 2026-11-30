import { describe, expect, it } from "vitest";
import { projectCreateSchema, projectInputSchema, projectUpdateSchema } from "./schema";

const A = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const B = "0b8c9a42-7e0d-4f6e-8d57-1b7a2d9c4e22";

const valid = { title: "Portfolio", tagline: "A personal site" };

function parse(input: Record<string, unknown>) {
  return projectInputSchema.safeParse({ ...valid, ...input });
}

function issuesAt(input: Record<string, unknown>, path: string): string[] {
  const result = parse(input);
  if (result.success) return [];
  return result.error.issues.filter((issue) => issue.path.join(".") === path).map((i) => i.message);
}

describe("projectInputSchema", () => {
  it("fills defaults for the optional fields", () => {
    const result = parse({});
    expect(result.success && result.data).toEqual({
      slug: "portfolio",
      title: "Portfolio",
      tagline: "A personal site",
      body: null,
      githubRepo: null,
      liveUrl: null,
      demoVideoUrl: null,
      demoVideoMediaId: null,
      thumbnailMediaId: null,
      featured: false,
      skillIds: [],
      screenshots: [],
    });
  });

  it("trims title and tagline and enforces their limits", () => {
    expect(parse({ title: "  Hi  " }).success && parse({ title: "  Hi  " })).toMatchObject({
      data: { title: "Hi", slug: "hi" },
    });
    expect(issuesAt({ title: "   " }, "title")).toEqual(["Title is required"]);
    expect(issuesAt({ title: "a".repeat(101) }, "title")).toHaveLength(1);
    expect(parse({ title: "a".repeat(100) }).success).toBe(true);
    expect(issuesAt({ tagline: "" }, "tagline")).toEqual(["Tagline is required"]);
    expect(issuesAt({ tagline: "a".repeat(161) }, "tagline")).toHaveLength(1);
    expect(parse({ tagline: "a".repeat(160) }).success).toBe(true);
  });

  it("limits the body to 20,000 characters and stores an empty one as null", () => {
    expect(issuesAt({ body: "a".repeat(20_001) }, "body")).toHaveLength(1);
    expect(parse({ body: "a".repeat(20_000) }).success).toBe(true);
    expect(parse({ body: "   " })).toMatchObject({ data: { body: null } });
  });

  describe("slug", () => {
    it("defaults to the slugified title", () => {
      expect(parse({ title: "Hello, World!", slug: "" })).toMatchObject({
        data: { slug: "hello-world" },
      });
    });

    it("keeps a valid submitted slug", () => {
      expect(parse({ slug: " my-slug " })).toMatchObject({ data: { slug: "my-slug" } });
    });

    it.each(["Bad Slug", "UPPER", "-lead", "trail-", "a--b", "a_b"])("rejects %s", (slug) => {
      expect(issuesAt({ slug }, "slug")).toEqual(["Enter a slug using a–z, 0–9 and hyphens"]);
    });

    it("rejects an empty slug when the title has no Latin characters", () => {
      expect(issuesAt({ title: "日本語のプロジェクト", slug: "" }, "slug")).toEqual([
        "Enter a slug using a–z, 0–9 and hyphens",
      ]);
    });

    it("accepts a non-Latin title when a slug is given", () => {
      expect(parse({ title: "日本語", slug: "nihongo" }).success).toBe(true);
    });
  });

  describe("links", () => {
    it("accepts https live urls only", () => {
      expect(parse({ liveUrl: "https://example.com" })).toMatchObject({
        data: { liveUrl: "https://example.com" },
      });
      expect(issuesAt({ liveUrl: "http://example.com" }, "liveUrl")).toHaveLength(1);
      expect(issuesAt({ liveUrl: "javascript:alert(1)" }, "liveUrl")).toHaveLength(1);
      expect(parse({ liveUrl: "" })).toMatchObject({ data: { liveUrl: null } });
    });

    it("rejects an unsupported demo video url", () => {
      expect(issuesAt({ demoVideoUrl: "https://example.com/video.mp4" }, "demoVideoUrl")).toEqual([
        "Use a YouTube, Vimeo or Loom link",
      ]);
    });

    it("stores a supported demo video url as entered", () => {
      expect(parse({ demoVideoUrl: " https://youtu.be/dQw4w9WgXcQ " })).toMatchObject({
        data: { demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ" },
      });
      expect(parse({ demoVideoUrl: "" })).toMatchObject({ data: { demoVideoUrl: null } });
    });

    it("normalizes the github repo to owner/name", () => {
      expect(parse({ githubRepo: "https://github.com/vercel/next.js/tree/canary" })).toMatchObject({
        data: { githubRepo: "vercel/next.js" },
      });
      expect(parse({ githubRepo: "" })).toMatchObject({ data: { githubRepo: null } });
      expect(issuesAt({ githubRepo: "not a repo" }, "githubRepo")).toEqual([
        "Use owner/name or a github.com link",
      ]);
    });
  });

  describe("tech stack", () => {
    it("deduplicates skill ids", () => {
      expect(parse({ skillIds: [A, B, A] })).toMatchObject({ data: { skillIds: [A, B] } });
    });

    it("allows at most 20 distinct skills", () => {
      const ids = (count: number) =>
        Array.from(
          { length: count },
          (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        );
      expect(parse({ skillIds: ids(20) }).success).toBe(true);
      expect(issuesAt({ skillIds: ids(21) }, "skillIds")).toEqual(["Choose at most 20 skills"]);
      expect(parse({ skillIds: [...ids(20), ...ids(20)] }).success).toBe(true);
    });

    it("rejects an id that is not a uuid", () => {
      expect(parse({ skillIds: ["nope"] }).success).toBe(false);
    });
  });

  describe("screenshots", () => {
    it("keeps the order and trims captions", () => {
      expect(
        parse({
          screenshots: [
            { mediaId: A, caption: " First " },
            { mediaId: B, caption: "" },
          ],
        }),
      ).toMatchObject({
        data: {
          screenshots: [
            { mediaId: A, caption: "First" },
            { mediaId: B, caption: "" },
          ],
        },
      });
    });

    it("allows at most 12", () => {
      const shots = (count: number) =>
        Array.from({ length: count }, () => ({ mediaId: A, caption: "" }));
      expect(parse({ screenshots: shots(12) }).success).toBe(true);
      expect(issuesAt({ screenshots: shots(13) }, "screenshots")).toEqual([
        "Add at most 12 screenshots",
      ]);
    });

    it("limits captions to 200 characters, keyed by row", () => {
      expect(
        issuesAt(
          { screenshots: [{ mediaId: A, caption: "a".repeat(201) }] },
          "screenshots.0.caption",
        ),
      ).toHaveLength(1);
    });

    it("requires a media id", () => {
      expect(parse({ screenshots: [{ mediaId: "x", caption: "" }] }).success).toBe(false);
    });
  });

  it("validates the thumbnail media id", () => {
    expect(parse({ thumbnailMediaId: A })).toMatchObject({ data: { thumbnailMediaId: A } });
    expect(parse({ thumbnailMediaId: "" })).toMatchObject({ data: { thumbnailMediaId: null } });
    expect(parse({ thumbnailMediaId: "nope" }).success).toBe(false);
  });
});

describe("projectCreateSchema", () => {
  it("needs only a title and starts with an empty tagline", () => {
    const result = projectCreateSchema.safeParse({ title: "Draft idea" });
    expect(result.success && result.data).toMatchObject({
      title: "Draft idea",
      slug: "draft-idea",
      tagline: "",
      skillIds: [],
      screenshots: [],
    });
  });

  it("still limits the tagline", () => {
    expect(projectCreateSchema.safeParse({ title: "T", tagline: "a".repeat(161) }).success).toBe(
      false,
    );
  });
});

describe("projectUpdateSchema", () => {
  it("requires a project id", () => {
    expect(projectUpdateSchema.safeParse(valid).success).toBe(false);
    expect(projectUpdateSchema.safeParse({ ...valid, id: A }).success).toBe(true);
  });
});
