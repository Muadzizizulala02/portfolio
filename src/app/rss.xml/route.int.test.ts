import { describe, expect, it, vi } from "vitest";
import { upsertProfile } from "@/features/profile/repository";
import { createPost } from "@/features/posts/repository";
import { input, publish } from "@tests/posts-fixtures";
import { withTestDb } from "@tests/test-db";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/env", () => ({ env: { SITE_URL: "https://example.com" } }));

import { GET, dynamic } from "./route";

describe("GET /rss.xml", () => {
  it("is rendered per request because the build has no database", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("serves RSS with the feed content type and a short shared-cache lifetime", () =>
    withTestDb(async () => {
      const response = await GET();
      expect(response.headers.get("Content-Type")).toBe("application/rss+xml; charset=utf-8");
      expect(response.headers.get("Cache-Control")).toBe("public, max-age=0, s-maxage=600");
    }));

  it("lists published posts and never a draft", () =>
    withTestDb(async () => {
      await publish("live-post", { title: "Live & kicking", excerpt: "Public excerpt" });
      await createPost(input({ slug: "draft-post", title: "Secret draft", excerpt: "Hidden" }));

      const xml = await (await GET()).text();

      expect(xml).toContain("<link>https://example.com/blog/live-post</link>");
      expect(xml).toContain("<title>Live &amp; kicking</title>");
      expect(xml).not.toContain("draft-post");
      expect(xml).not.toContain("Secret draft");
      expect(xml).not.toContain("Hidden");
    }));

  it("returns a valid empty feed titled with the owner name", () =>
    withTestDb(async () => {
      await upsertProfile({
        name: "Ada Lovelace",
        headline: "Engineer",
        bio: "",
        currentFocus: "",
        contactEmail: "",
        avatarMediaId: null,
        resumeMediaId: null,
      } as Parameters<typeof upsertProfile>[0]);

      const xml = await (await GET()).text();

      expect(xml).not.toContain("<item>");
      expect(xml).toContain("<title>Blog · Ada Lovelace</title>");
    }));

  it("titles the feed with the fallback name before a Profile exists", () =>
    withTestDb(async () => {
      expect(await (await GET()).text()).toContain("<title>Blog · Portfolio</title>");
    }));
});
