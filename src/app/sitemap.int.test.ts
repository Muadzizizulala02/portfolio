import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { projects } from "@/db/schema";
import { createPost } from "@/features/posts/repository";
import { createProject, setProjectStatus } from "@/features/projects/repository";
import { input as postInput, publish } from "@tests/posts-fixtures";
import { input as projectInput } from "@tests/projects-fixtures";
import { withTestDb } from "@tests/test-db";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/env", () => ({ env: { SITE_URL: "https://example.com" } }));

import sitemap, { dynamic } from "./sitemap";

const STATIC_URLS = [
  "https://example.com/",
  "https://example.com/about",
  "https://example.com/projects",
  "https://example.com/blog",
  "https://example.com/gallery",
];

async function publishProject(slug: string) {
  const project = await createProject(projectInput({ slug, title: slug }));
  return (await setProjectStatus(project.id, "published"))!;
}

describe("sitemap", () => {
  it("is rendered per request because the build has no database", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("lists only the static routes when nothing is published", () =>
    withTestDb(async () => {
      const urls = (await sitemap()).map((entry) => entry.url);
      expect(urls).toEqual(STATIC_URLS);
    }));

  it("includes published posts and projects and excludes drafts", () =>
    withTestDb(async () => {
      await publish("live-post");
      await createPost(postInput({ slug: "draft-post" }));
      await publishProject("live-project");
      await createProject(projectInput({ slug: "draft-project" }));

      const urls = (await sitemap()).map((entry) => entry.url);

      expect(urls).toEqual([
        ...STATIC_URLS,
        "https://example.com/projects/live-project",
        "https://example.com/blog/live-post",
      ]);
      expect(urls.join("\n")).not.toContain("draft");
    }));

  it("drops an entry once its post is unpublished", () =>
    withTestDb(async (db) => {
      const project = await publishProject("gone");
      await setProjectStatus(project.id, "draft");
      expect((await sitemap()).map((entry) => entry.url)).not.toContain(
        "https://example.com/projects/gone",
      );
      expect(await db.select().from(projects).where(eq(projects.slug, "gone"))).toHaveLength(1);
    }));

  it("uses updatedAt as lastModified", () =>
    withTestDb(async (db) => {
      const post = await publish("dated");
      const project = await publishProject("dated-project");
      const edited = new Date("2026-05-01T08:00:00Z");
      await db.update(projects).set({ updatedAt: edited }).where(eq(projects.id, project.id));

      const entries = await sitemap();
      const projectEntry = entries.find((entry) => entry.url.endsWith("/projects/dated-project"));
      const postEntry = entries.find((entry) => entry.url.endsWith("/blog/dated"));

      expect(projectEntry?.lastModified).toEqual(edited);
      expect(postEntry?.lastModified).toEqual(post.updatedAt);
    }));
});
