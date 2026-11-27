import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { projects } from "@/db/schema";
import {
  createProject,
  deleteProject,
  reorderProjects,
  setProjectStatus,
  updateProject,
} from "./actions";
import { createProject as createInRepo, getProjectForEdit } from "./repository";
import {
  MISSING,
  dataOf,
  fieldErrorsOf,
  input as repoInput,
  insertMedia,
  insertSkill,
  snapshot,
} from "@tests/projects-fixtures";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const validInput = { title: "Portfolio", tagline: "My site" };

describe("projects actions", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  describe("owner guard", () => {
    beforeEach(() => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    });

    const cases: [string, (id: string) => Promise<unknown>][] = [
      ["createProject", () => createProject(validInput)],
      ["updateProject", (id) => updateProject({ ...validInput, id, title: "Hacked" })],
      ["deleteProject", (id) => deleteProject(id)],
      ["reorderProjects", (id) => reorderProjects([id])],
      ["setProjectStatus", (id) => setProjectStatus(id, "published")],
    ];

    it.each(cases)("%s refuses a non-Owner without writing or revalidating", (_name, run) =>
      withTestDb(async (db) => {
        const project = await createInRepo(repoInput());
        const before = await snapshot(db);

        await expect(run(project.id)).rejects.toThrow("NEXT_REDIRECT");

        expect(await snapshot(db)).toEqual(before);
        expect(revalidatePath).not.toHaveBeenCalled();
      }),
    );
  });

  describe("createProject", () => {
    it("creates a draft with only a title and revalidates the site", () =>
      withTestDb(async () => {
        const created = dataOf<{ id: string; slug: string; status: string; tagline: string }>(
          await createProject({ title: "Brand New" }),
        );
        expect(created).toMatchObject({ slug: "brand-new", status: "draft", tagline: "" });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("saves the full form in one go", () =>
      withTestDb(async (db) => {
        const skill = await insertSkill(db);
        const thumb = await insertMedia(db);
        const shot = await insertMedia(db);

        const created = dataOf<{ id: string }>(
          await createProject({
            ...validInput,
            slug: "custom",
            body: "# Hello",
            githubRepo: "https://github.com/vercel/next.js/tree/canary",
            liveUrl: "https://example.com",
            demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
            thumbnailMediaId: thumb.id,
            featured: true,
            skillIds: [skill.id, skill.id],
            screenshots: [{ mediaId: shot.id, caption: "Home" }],
          }),
        );

        const edit = await getProjectForEdit(created.id);
        expect(edit!.project).toMatchObject({
          slug: "custom",
          githubRepo: "vercel/next.js",
          demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
          featured: true,
        });
        expect(edit!.skillIds).toEqual([skill.id]);
        expect(edit!.screenshots.map((s) => s.caption)).toEqual(["Home"]);
      }));

    it("asks for a slug when a non-Latin title cannot produce one", () =>
      withTestDb(async (db) => {
        const result = await createProject({ title: "日本語のプロジェクト" });
        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result).slug).toEqual(["Enter a slug using a–z, 0–9 and hyphens"]);
        expect(await db.select().from(projects)).toHaveLength(0);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("accepts a non-Latin title with an explicit slug", () =>
      withTestDb(async () => {
        const result = await createProject({ title: "日本語", slug: "nihongo" });
        expect(dataOf<{ slug: string }>(result).slug).toBe("nihongo");
      }));

    it("maps a duplicate slug to a field error instead of throwing", () =>
      withTestDb(async (db) => {
        await createProject({ title: "Same Title" });
        const result = await createProject({ title: "Same Title" });
        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result).slug).toEqual(["Slug already in use"]);
        expect(await db.select().from(projects)).toHaveLength(1);
        expect(revalidatePath).toHaveBeenCalledTimes(1);
      }));

    it("reports a validation error per field and writes nothing", () =>
      withTestDb(async (db) => {
        const result = await createProject({
          title: "",
          liveUrl: "http://insecure.example",
          demoVideoUrl: "https://example.com/v.mp4",
          githubRepo: "nope nope",
        });
        const errors = fieldErrorsOf(result);
        expect(Object.keys(errors).sort()).toEqual([
          "demoVideoUrl",
          "githubRepo",
          "liveUrl",
          "title",
        ]);
        expect(errors.demoVideoUrl).toEqual(["Use a YouTube, Vimeo or Loom link"]);
        expect(await db.select().from(projects)).toHaveLength(0);
      }));

    it("rejects a thumbnail that is not an uploaded image", () =>
      withTestDb(async (db) => {
        const pdf = await insertMedia(db, { kind: "file", contentType: "application/pdf" });
        const pending = await insertMedia(db, { finalizedAt: null });

        const wrongKind = await createProject({ ...validInput, thumbnailMediaId: pdf.id });
        expect(fieldErrorsOf(wrongKind).thumbnailMediaId).toEqual([
          "The selected file is not a valid thumbnail.",
        ]);
        const notFinal = await createProject({ ...validInput, thumbnailMediaId: pending.id });
        expect(fieldErrorsOf(notFinal).thumbnailMediaId).toEqual([
          "The selected thumbnail was not found. Upload it again.",
        ]);
        expect(await db.select().from(projects)).toHaveLength(0);
      }));

    it("rejects a missing or non-image screenshot, keyed by row", () =>
      withTestDb(async (db) => {
        const ok = await insertMedia(db);
        const pdf = await insertMedia(db, { kind: "file", contentType: "application/pdf" });

        const result = await createProject({
          ...validInput,
          screenshots: [
            { mediaId: ok.id, caption: "" },
            { mediaId: MISSING, caption: "" },
            { mediaId: pdf.id, caption: "" },
          ],
        });

        const errors = fieldErrorsOf(result);
        expect(Object.keys(errors).sort()).toEqual([
          "screenshots.1.mediaId",
          "screenshots.2.mediaId",
        ]);
        expect(errors["screenshots.2.mediaId"]).toEqual([
          "The selected file is not a valid screenshot.",
        ]);
        expect(await db.select().from(projects)).toHaveLength(0);
      }));

    it("rejects a skill that does not exist", () =>
      withTestDb(async (db) => {
        const result = await createProject({ ...validInput, skillIds: [MISSING] });
        expect(fieldErrorsOf(result).skillIds).toHaveLength(1);
        expect(await db.select().from(projects)).toHaveLength(0);
      }));

    it("returns a friendly message for an unexpected database failure", () =>
      withTestDb(async (db) => {
        const insert = vi
          .spyOn(db, "transaction")
          .mockRejectedValueOnce(new Error("secret detail"));
        const result = await createProject(validInput);
        insert.mockRestore();
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
      }));

    it("maps a foreign key failure raised during the save to a friendly message", () =>
      withTestDb(async (db) => {
        const failing = vi
          .spyOn(db, "transaction")
          .mockRejectedValueOnce(Object.assign(new Error("fk"), { code: "23503" }));
        const result = await createProject(validInput);
        failing.mockRestore();
        expect(result.success).toBe(false);
        expect((result as { error: string }).error).toContain("no longer exists");
      }));
  });
});
