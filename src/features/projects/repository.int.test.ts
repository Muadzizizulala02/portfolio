import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media, projectScreenshots, projectSkills, projects, skills } from "@/db/schema";
import { pgErrorCode } from "@/db/errors";
import {
  createProject,
  deleteProject,
  findMissingSkillIds,
  getProjectForEdit,
  listAllProjects,
  reorderProjects,
  setProjectStatus,
  updateProject,
} from "./repository";
import { MISSING, input, insertImage, insertSkills, publish } from "@tests/projects-fixtures";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

describe("projects repository writes", () => {
  describe("createProject", () => {
    it("appends each new project at the end of the order", () =>
      withTestDb(async () => {
        const a = await createProject(input({ slug: "a" }));
        const b = await createProject(input({ slug: "b" }));
        expect([a.position, b.position]).toEqual([0, 1]);
        expect(a.status).toBe("draft");
        expect(a.publishedAt).toBeNull();
      }));

    it("saves tech stack skills and screenshots in order", () =>
      withTestDb(async (db) => {
        const { react, next, ts } = await insertSkills(db);
        const one = await insertImage(db);
        const two = await insertImage(db);
        const three = await insertImage(db);
        const created = await createProject(
          input({
            skillIds: [ts.id, react.id, next.id],
            screenshots: [
              { mediaId: three.id, caption: "third first" },
              { mediaId: one.id, caption: "" },
              { mediaId: two.id, caption: "last" },
            ],
          }),
        );

        const edit = await getProjectForEdit(created.id);
        expect(edit!.screenshots.map((s) => [s.media.id, s.caption])).toEqual([
          [three.id, "third first"],
          [one.id, ""],
          [two.id, "last"],
        ]);
        expect(new Set(edit!.skillIds)).toEqual(new Set([ts.id, react.id, next.id]));
      }));

    it("stores the fields it is given", () =>
      withTestDb(async (db) => {
        const thumb = await insertImage(db);
        const created = await createProject(
          input({
            body: "# Hi",
            githubRepo: "vercel/next.js",
            liveUrl: "https://example.com",
            demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
            thumbnailMediaId: thumb.id,
            featured: true,
          }),
        );
        expect(created).toMatchObject({
          body: "# Hi",
          githubRepo: "vercel/next.js",
          liveUrl: "https://example.com",
          demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
          thumbnailMediaId: thumb.id,
          featured: true,
        });
      }));

    it("rejects a duplicate slug and leaves no partial rows", () =>
      withTestDb(async (db) => {
        const image = await insertImage(db);
        await createProject(input({ slug: "taken" }));
        const error = await createProject(
          input({ slug: "taken", screenshots: [{ mediaId: image.id, caption: "" }] }),
        ).catch((caught: unknown) => caught);
        expect(pgErrorCode(error)).toBe("23505");
        expect(await db.select().from(projects)).toHaveLength(1);
        expect(await db.select().from(projectScreenshots)).toHaveLength(0);
      }));

    it("rolls back the project when a screenshot insert fails", () =>
      withTestDb(async (db) => {
        const error = await createProject(
          input({ screenshots: [{ mediaId: MISSING, caption: "" }] }),
        ).catch((caught: unknown) => caught);
        expect(pgErrorCode(error)).toBe("23503");
        expect(await db.select().from(projects)).toHaveLength(0);
      }));
  });

  describe("updateProject", () => {
    it("replaces the fields, skills and screenshots wholesale", () =>
      withTestDb(async (db) => {
        const { react, next } = await insertSkills(db);
        const one = await insertImage(db);
        const two = await insertImage(db);
        const created = await createProject(
          input({ skillIds: [react.id], screenshots: [{ mediaId: one.id, caption: "old" }] }),
        );

        const updated = await updateProject(
          created.id,
          input({
            title: "Renamed",
            slug: "renamed",
            skillIds: [next.id],
            screenshots: [{ mediaId: two.id, caption: "new" }],
          }),
        );

        expect(updated).toMatchObject({ id: created.id, title: "Renamed", slug: "renamed" });
        const edit = await getProjectForEdit(created.id);
        expect(edit!.skillIds).toEqual([next.id]);
        expect(edit!.screenshots.map((s) => s.caption)).toEqual(["new"]);
      }));

    it("keeps status, position and publishedAt", () =>
      withTestDb(async () => {
        await createProject(input({ slug: "first" }));
        const second = await publish("second");
        const before = (await getProjectForEdit(second.id))!.project;

        const updated = await updateProject(second.id, input({ slug: "second", title: "Edited" }));

        expect(updated).toMatchObject({ status: "published", position: 1 });
        expect(updated!.publishedAt).toEqual(before.publishedAt);
      }));

    it("returns null for an unknown id", () =>
      withTestDb(async () => {
        expect(await updateProject(MISSING, input())).toBeNull();
      }));

    it("keeps the previous skills and screenshots when a screenshot insert fails", () =>
      withTestDb(async (db) => {
        const { react, next } = await insertSkills(db);
        const image = await insertImage(db);
        const created = await createProject(
          input({ skillIds: [react.id], screenshots: [{ mediaId: image.id, caption: "keep" }] }),
        );

        const error = await updateProject(
          created.id,
          input({
            title: "Should not stick",
            skillIds: [next.id],
            screenshots: [{ mediaId: MISSING, caption: "" }],
          }),
        ).catch((caught: unknown) => caught);

        expect(pgErrorCode(error)).toBe("23503");
        const edit = await getProjectForEdit(created.id);
        expect(edit!.project.title).toBe("Alpha");
        expect(edit!.skillIds).toEqual([react.id]);
        expect(edit!.screenshots.map((s) => s.caption)).toEqual(["keep"]);
      }));

    it("rejects a slug used by another project", () =>
      withTestDb(async () => {
        await createProject(input({ slug: "one" }));
        const two = await createProject(input({ slug: "two" }));
        const error = await updateProject(two.id, input({ slug: "one" })).catch(
          (caught: unknown) => caught,
        );
        expect(pgErrorCode(error)).toBe("23505");
      }));
  });

  describe("setProjectStatus", () => {
    it("sets publishedAt on the first publish and keeps it on republish and unpublish", () =>
      withTestDb(async () => {
        const created = await createProject(input());

        const first = await setProjectStatus(created.id, "published");
        expect(first!.status).toBe("published");
        expect(first!.publishedAt).toBeInstanceOf(Date);

        const unpublished = await setProjectStatus(created.id, "draft");
        expect(unpublished!.status).toBe("draft");
        expect(unpublished!.publishedAt).toEqual(first!.publishedAt);

        await new Promise((resolve) => setTimeout(resolve, 15));
        const again = await setProjectStatus(created.id, "published");
        expect(again!.publishedAt).toEqual(first!.publishedAt);
      }));

    it("returns null for an unknown id", () =>
      withTestDb(async () => {
        expect(await setProjectStatus(MISSING, "published")).toBeNull();
      }));
  });

  describe("reorderProjects", () => {
    it("writes positions in the given order", () =>
      withTestDb(async () => {
        const a = await createProject(input({ slug: "a" }));
        const b = await createProject(input({ slug: "b" }));
        const c = await createProject(input({ slug: "c" }));
        expect(await reorderProjects([c.id, a.id, b.id])).toBe(true);
        expect((await listAllProjects()).map((p) => p.slug)).toEqual(["c", "a", "b"]);
      }));

    it("writes nothing unless the ids are exactly the current set", () =>
      withTestDb(async () => {
        const a = await createProject(input({ slug: "a" }));
        const b = await createProject(input({ slug: "b" }));
        expect(await reorderProjects([b.id])).toBe(false);
        expect(await reorderProjects([b.id, a.id, MISSING])).toBe(false);
        expect(await reorderProjects([b.id, b.id])).toBe(false);
        expect((await listAllProjects()).map((p) => p.slug)).toEqual(["a", "b"]);
      }));
  });

  describe("deleteProject", () => {
    it("cascades skills and screenshots but never deletes the media or skills", () =>
      withTestDb(async (db) => {
        const { react } = await insertSkills(db);
        const image = await insertImage(db);
        const created = await createProject(
          input({ skillIds: [react.id], screenshots: [{ mediaId: image.id, caption: "" }] }),
        );

        await deleteProject(created.id);

        expect(await db.select().from(projects)).toHaveLength(0);
        expect(await db.select().from(projectSkills)).toHaveLength(0);
        expect(await db.select().from(projectScreenshots)).toHaveLength(0);
        expect(await db.select().from(media).where(eq(media.id, image.id))).toHaveLength(1);
        expect(await db.select().from(skills).where(eq(skills.id, react.id))).toHaveLength(1);
      }));
  });

  describe("findMissingSkillIds", () => {
    it("returns the ids that do not exist", () =>
      withTestDb(async (db) => {
        const { react } = await insertSkills(db);
        expect(await findMissingSkillIds([react.id, MISSING])).toEqual([MISSING]);
        expect(await findMissingSkillIds([])).toEqual([]);
      }));
  });
});
