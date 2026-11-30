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
import { createProject as createInRepo, getProjectForEdit, listAllProjects } from "./repository";
import {
  MISSING,
  dataOf,
  fieldErrorsOf,
  input as repoInput,
  insertMedia,
  insertSkill,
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

  describe("updateProject", () => {
    it("replaces the fields and lists and revalidates", () =>
      withTestDb(async (db) => {
        const old = await insertSkill(db, "Old");
        const next = await insertSkill(db, "Next");
        const shot = await insertMedia(db);
        const project = await createInRepo(repoInput({ skillIds: [old.id] }));

        const result = await updateProject({
          id: project.id,
          title: "Renamed",
          tagline: "Better",
          slug: "",
          skillIds: [next.id],
          screenshots: [{ mediaId: shot.id, caption: "New" }],
          featured: true,
        });

        expect(dataOf<{ slug: string }>(result).slug).toBe("renamed");
        const edit = await getProjectForEdit(project.id);
        expect(edit!.skillIds).toEqual([next.id]);
        expect(edit!.screenshots).toHaveLength(1);
        expect(edit!.project.featured).toBe(true);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("saves an uploaded demo video and rejects media that is not a video", () =>
      withTestDb(async (db) => {
        const video = await insertMedia(db, { kind: "video", contentType: "video/mp4" });
        const image = await insertMedia(db);
        const project = await createInRepo(repoInput());
        const save = (demoVideoMediaId: string) =>
          updateProject({ ...validInput, id: project.id, demoVideoMediaId });

        expect((await save(video.id)).success).toBe(true);
        expect(fieldErrorsOf(await save(image.id)).demoVideoMediaId).toEqual([
          "The selected file is not a valid demo video.",
        ]);
        expect((await getProjectForEdit(project.id))!.project.demoVideoMediaId).toBe(video.id);
      }));

    it("reports a duplicate slug as a field error and keeps the old data", () =>
      withTestDb(async (db) => {
        await createInRepo(repoInput({ slug: "taken" }));
        const other = await createInRepo(repoInput({ slug: "other", title: "Other" }));

        const result = await updateProject({ ...validInput, id: other.id, slug: "taken" });

        expect(fieldErrorsOf(result).slug).toEqual(["Slug already in use"]);
        expect((await getProjectForEdit(other.id))!.project.slug).toBe("other");
        expect(revalidatePath).not.toHaveBeenCalled();
        expect(await db.select().from(projects)).toHaveLength(2);
      }));

    it("asks for a slug when a non-Latin title cannot produce one", () =>
      withTestDb(async () => {
        const project = await createInRepo(repoInput());
        const result = await updateProject({
          id: project.id,
          title: "日本語",
          tagline: "t",
          slug: "",
        });
        expect(fieldErrorsOf(result).slug).toHaveLength(1);
      }));

    it("keeps the previous skills and screenshots when validation fails", () =>
      withTestDb(async (db) => {
        const skill = await insertSkill(db);
        const shot = await insertMedia(db);
        const project = await createInRepo(
          repoInput({ skillIds: [skill.id], screenshots: [{ mediaId: shot.id, caption: "keep" }] }),
        );

        const result = await updateProject({
          ...validInput,
          id: project.id,
          screenshots: [{ mediaId: MISSING, caption: "" }],
        });

        expect(result.success).toBe(false);
        const edit = await getProjectForEdit(project.id);
        expect(edit!.skillIds).toEqual([skill.id]);
        expect(edit!.screenshots.map((s) => s.caption)).toEqual(["keep"]);
      }));

    it("fails for an unknown project", () =>
      withTestDb(async () => {
        const result = await updateProject({ ...validInput, id: MISSING });
        expect(result).toEqual({ success: false, error: "Project not found" });
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("requires a tagline when saving an existing project", () =>
      withTestDb(async () => {
        const project = await createInRepo(repoInput());
        const result = await updateProject({ id: project.id, title: "T", tagline: "" });
        expect(fieldErrorsOf(result).tagline).toEqual(["Tagline is required"]);
      }));

    it("rejects an invalid id", () =>
      withTestDb(async () => {
        const result = await updateProject({ ...validInput, id: "nope" });
        expect(result.success).toBe(false);
      }));
  });

  describe("setProjectStatus", () => {
    it("publishes, then unpublishes, keeping publishedAt", () =>
      withTestDb(async () => {
        const project = await createInRepo(repoInput());

        const published = dataOf<{ status: string; publishedAt: Date }>(
          await setProjectStatus(project.id, "published"),
        );
        expect(published.status).toBe("published");
        expect(published.publishedAt).toBeInstanceOf(Date);

        const draft = dataOf<{ status: string; publishedAt: Date }>(
          await setProjectStatus(project.id, "draft"),
        );
        expect(draft.status).toBe("draft");
        expect(draft.publishedAt).toEqual(published.publishedAt);
        expect(revalidatePath).toHaveBeenCalledTimes(2);
      }));

    it("refuses to publish a project without a tagline", () =>
      withTestDb(async () => {
        const created = dataOf<{ id: string }>(await createProject({ title: "Stub" }));
        const result = await setProjectStatus(created.id, "published");
        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result).tagline).toBeDefined();
        expect((await getProjectForEdit(created.id))!.project.status).toBe("draft");
        expect(revalidatePath).toHaveBeenCalledTimes(1);
      }));

    it("allows unpublishing a project regardless of its tagline", () =>
      withTestDb(async () => {
        const created = dataOf<{ id: string }>(await createProject({ title: "Stub" }));
        expect((await setProjectStatus(created.id, "draft")).success).toBe(true);
      }));

    it("rejects an unknown project, a bad id and a bad status", () =>
      withTestDb(async () => {
        expect(await setProjectStatus(MISSING, "published")).toEqual({
          success: false,
          error: "Project not found",
        });
        expect((await setProjectStatus("nope", "published")).success).toBe(false);
        const project = await createInRepo(repoInput());
        expect(await setProjectStatus(project.id, "archived")).toEqual({
          success: false,
          error: "Invalid status",
        });
      }));

    it("returns a friendly message when the database fails", () =>
      withTestDb(async (db) => {
        const project = await createInRepo(repoInput());
        const failing = vi.spyOn(db, "select").mockImplementationOnce(() => {
          throw new Error("boom");
        });
        const result = await setProjectStatus(project.id, "published");
        failing.mockRestore();
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
      }));
  });

  describe("deleteProject", () => {
    it("deletes the project and revalidates", () =>
      withTestDb(async (db) => {
        const project = await createInRepo(repoInput());
        expect((await deleteProject(project.id)).success).toBe(true);
        expect(await db.select().from(projects)).toHaveLength(0);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("rejects an invalid id", () =>
      withTestDb(async () => {
        expect((await deleteProject("nope")).success).toBe(false);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("returns a friendly message when the database fails", () =>
      withTestDb(async (db) => {
        const failing = vi.spyOn(db, "delete").mockImplementationOnce(() => {
          throw new Error("boom");
        });
        const result = await deleteProject(MISSING);
        failing.mockRestore();
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
      }));
  });

  describe("reorderProjects", () => {
    it("saves the new order and revalidates", () =>
      withTestDb(async () => {
        const a = await createInRepo(repoInput({ slug: "a" }));
        const b = await createInRepo(repoInput({ slug: "b" }));
        expect((await reorderProjects([b.id, a.id])).success).toBe(true);
        expect((await listAllProjects()).map((p) => p.slug)).toEqual(["b", "a"]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("refuses a stale list without writing", () =>
      withTestDb(async () => {
        const a = await createInRepo(repoInput({ slug: "a" }));
        await createInRepo(repoInput({ slug: "b" }));
        const result = await reorderProjects([a.id]);
        expect(result).toEqual({
          success: false,
          error: "The list changed. Reload the page and try again.",
        });
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects ids that are not uuids", () =>
      withTestDb(async () => {
        expect((await reorderProjects(["x"])).success).toBe(false);
      }));

    it("returns a friendly message when the database fails", () =>
      withTestDb(async (db) => {
        const failing = vi.spyOn(db, "transaction").mockRejectedValueOnce(new Error("boom"));
        const result = await reorderProjects([MISSING]);
        failing.mockRestore();
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
      }));
  });
});
