import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import {
  createProject,
  getProjectForEdit,
  getPublishedProject,
  getPublishedProjectPreview,
  listAllProjects,
  listPublishedProjects,
  reorderProjects,
} from "./repository";
import {
  MISSING,
  idsExcept,
  input,
  insertImage,
  insertMedia,
  insertSkills,
  publish,
} from "@tests/projects-fixtures";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

describe("projects repository reads", () => {
  describe("public reads", () => {
    it("getPublishedProjectPreview returns only title and tagline, and null for drafts and unknown slugs", () =>
      withTestDb(async () => {
        await publish("live", { title: "Live", tagline: "Tag", body: "secret body" });
        await createProject(input({ slug: "secret", title: "Hidden" }));
        expect(await getPublishedProjectPreview("live")).toEqual({ title: "Live", tagline: "Tag" });
        expect(await getPublishedProjectPreview("secret")).toBeNull();
        expect(await getPublishedProjectPreview("nope")).toBeNull();
      }));

    it("getPublishedProject returns null for a draft and for an unknown slug", () =>
      withTestDb(async () => {
        await createProject(input({ slug: "secret" }));
        expect(await getPublishedProject("secret")).toBeNull();
        expect(await getPublishedProject("nope")).toBeNull();
      }));

    it("getPublishedProject returns the full detail", () =>
      withTestDb(async (db) => {
        const { react, ts } = await insertSkills(db);
        const thumb = await insertImage(db);
        const shot = await insertImage(db);
        await publish("full", {
          tagline: "Everything",
          body: "Some **bold** text",
          githubRepo: "vercel/next.js",
          liveUrl: "https://example.com",
          demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
          thumbnailMediaId: thumb.id,
          featured: true,
          skillIds: [ts.id, react.id],
          screenshots: [{ mediaId: shot.id, caption: "Home" }],
        });

        const detail = await getPublishedProject("full");

        expect(detail).toMatchObject({
          slug: "full",
          title: "full",
          tagline: "Everything",
          featured: true,
          status: "published",
          githubRepo: "vercel/next.js",
          liveUrl: "https://example.com",
          demoEmbedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        });
        expect(detail!.thumbnail?.id).toBe(thumb.id);
        expect(detail!.bodyHtml).toContain("<strong>bold</strong>");
        expect(detail!.screenshots.map((s) => [s.media.id, s.caption])).toEqual([
          [shot.id, "Home"],
        ]);
        expect(detail!.skills.map((s) => s.name)).toEqual(["React", "TypeScript"]);
        expect(detail!.skills[0]).toEqual({ id: react.id, name: "React", iconSlug: "react" });
      }));

    it("returns the uploaded demo video for the public page and the editor", () =>
      withTestDb(async (db) => {
        const video = await insertMedia(db, { kind: "video", contentType: "video/mp4" });
        const project = await publish("clip", { demoVideoMediaId: video.id });
        expect((await getPublishedProject("clip"))!.demoVideo?.id).toBe(video.id);
        expect((await getProjectForEdit(project.id))!.demoVideo?.id).toBe(video.id);
      }));

    it("returns null for the optional detail fields when they are empty", () =>
      withTestDb(async () => {
        await publish("bare");
        const detail = await getPublishedProject("bare");
        expect(detail).toMatchObject({
          thumbnail: null,
          githubRepo: null,
          liveUrl: null,
          demoEmbedUrl: null,
          demoVideo: null,
          bodyHtml: null,
          screenshots: [],
          skills: [],
        });
      }));

    it("orders skills by category, then position", () =>
      withTestDb(async (db) => {
        const { react, next, ts } = await insertSkills(db);
        await publish("stack", { skillIds: [ts.id, react.id, next.id] });
        const detail = await getPublishedProject("stack");
        expect(detail!.skills.map((s) => s.name)).toEqual(["Next.js", "React", "TypeScript"]);
      }));

    it("lists only published projects, in position order", () =>
      withTestDb(async () => {
        await publish("one");
        await createProject(input({ slug: "draft" }));
        await publish("three");
        const two = await publish("two");
        await reorderProjects([two.id, ...(await idsExcept(two.id))]);

        const list = await listPublishedProjects();
        expect(list.map((p) => p.slug)).toEqual(["two", "one", "three"]);
      }));

    it("listPublishedProjects({ featuredOnly }) returns only featured published, in position order", () =>
      withTestDb(async () => {
        await publish("plain");
        await publish("star-b", { featured: true });
        await createProject(input({ slug: "star-draft", featured: true }));
        await publish("star-a", { featured: true });

        const list = await listPublishedProjects({ featuredOnly: true });
        expect(list.map((p) => p.slug)).toEqual(["star-b", "star-a"]);
        expect(list.every((p) => p.featured && p.status === "published")).toBe(true);
      }));

    it("returns cards with their thumbnail and skills", () =>
      withTestDb(async (db) => {
        const { react } = await insertSkills(db);
        const thumb = await insertImage(db);
        await publish("card", { thumbnailMediaId: thumb.id, skillIds: [react.id] });
        const [card] = await listPublishedProjects();
        expect(card!.thumbnail?.id).toBe(thumb.id);
        expect(card!.skills).toEqual([{ id: react.id, name: "React", iconSlug: "react" }]);
        expect(card).not.toHaveProperty("body");
      }));

    it("returns an empty list when nothing is published", () =>
      withTestDb(async () => {
        expect(await listPublishedProjects()).toEqual([]);
      }));
  });

  describe("admin reads", () => {
    it("listAllProjects includes drafts in position order", () =>
      withTestDb(async () => {
        await createProject(input({ slug: "a" }));
        await publish("b");
        const list = await listAllProjects();
        expect(list.map((p) => [p.slug, p.status])).toEqual([
          ["a", "draft"],
          ["b", "published"],
        ]);
      }));

    it("getProjectForEdit returns null for an unknown id", () =>
      withTestDb(async () => {
        expect(await getProjectForEdit(MISSING)).toBeNull();
      }));

    it("getProjectForEdit returns the raw stored fields", () =>
      withTestDb(async (db) => {
        const thumb = await insertImage(db);
        const created = await createProject(
          input({
            body: "# Raw",
            demoVideoUrl: "https://vimeo.com/76979871",
            thumbnailMediaId: thumb.id,
          }),
        );
        const edit = await getProjectForEdit(created.id);
        expect(edit!.project).toMatchObject({
          body: "# Raw",
          demoVideoUrl: "https://vimeo.com/76979871",
        });
        expect(edit!.thumbnail?.id).toBe(thumb.id);
      }));
  });
});
