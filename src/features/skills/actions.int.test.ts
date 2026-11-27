import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media, skillCategories, skills } from "@/db/schema";
import { createCategory, createSkill, listSkillsByCategory } from "./repository";
import {
  createCategory as createCategoryAction,
  createSkill as createSkillAction,
  deleteCategory,
  deleteSkill,
  renameCategory,
  reorderCategories,
  reorderSkills,
  updateSkill,
} from "./actions";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

type Db = Parameters<Parameters<typeof withTestDb>[0]>[0];

const repoSkill = (categoryId: string, name: string) => ({
  categoryId,
  name,
  note: null,
  url: null,
  iconSlug: null,
  iconMediaId: null,
});

const snapshot = async (db: Db) => ({
  categories: await db.select().from(skillCategories),
  skills: await db.select().from(skills),
});

async function insertMedia(db: Db, overrides: Partial<typeof media.$inferInsert> = {}) {
  const [row] = await db
    .insert(media)
    .values({
      kind: "image",
      key: `k-${Math.random()}`,
      contentType: "image/png",
      bytes: 1,
      finalizedAt: new Date(),
      ...overrides,
    })
    .returning();
  return row!;
}

function fieldErrorsOf(result: { success: boolean }): Record<string, string[]> {
  const failure = result as { success: false; fieldErrors?: Record<string, string[]> };
  return failure.fieldErrors ?? {};
}

describe("skills actions", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  describe("owner guard", () => {
    beforeEach(() => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    });

    const cases: [string, (ids: { c: string; s: string }) => Promise<unknown>][] = [
      ["createCategory", () => createCategoryAction({ name: "New" })],
      ["renameCategory", ({ c }) => renameCategory({ id: c, name: "Renamed" })],
      ["deleteCategory", ({ c }) => deleteCategory(c)],
      ["reorderCategories", ({ c }) => reorderCategories([c])],
      ["createSkill", ({ c }) => createSkillAction({ categoryId: c, name: "New" })],
      ["updateSkill", ({ c, s }) => updateSkill({ id: s, categoryId: c, name: "Renamed" })],
      ["deleteSkill", ({ s }) => deleteSkill(s)],
      ["reorderSkills", ({ c, s }) => reorderSkills(c, [s])],
    ];

    it.each(cases)("%s rejects a non-owner with no write and no revalidate", (_name, call) =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        const skill = await createSkill(repoSkill(category.id, "React"));
        const before = await snapshot(db);

        await expect(call({ c: category.id, s: skill.id })).rejects.toThrow("NEXT_REDIRECT");

        expect(await snapshot(db)).toEqual(before);
        expect(revalidatePath).not.toHaveBeenCalled();
      }),
    );
  });

  describe("categories", () => {
    it("creates a category and revalidates", () =>
      withTestDb(async (db) => {
        const result = await createCategoryAction({ name: " Frameworks " });
        expect(result).toMatchObject({ success: true, data: { name: "Frameworks" } });
        expect((await snapshot(db)).categories).toHaveLength(1);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("rejects an invalid name without writing", () =>
      withTestDb(async (db) => {
        const result = await createCategoryAction({ name: "" });
        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result)).toHaveProperty("name");
        expect((await snapshot(db)).categories).toEqual([]);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("maps a duplicate name to a field error on create and rename", () =>
      withTestDb(async () => {
        await createCategoryAction({ name: "Frameworks" });
        const other = await createCategory("Languages");
        const message = ["A category with this name already exists"];

        const created = await createCategoryAction({ name: "Frameworks" });
        expect(fieldErrorsOf(created)).toEqual({ name: message });

        const renamed = await renameCategory({ id: other.id, name: "Frameworks" });
        expect(fieldErrorsOf(renamed)).toEqual({ name: message });
        expect(revalidatePath).toHaveBeenCalledTimes(1);
      }));

    it("renames a category and reports an unknown one", () =>
      withTestDb(async () => {
        const category = await createCategory("Old");
        const renamed = await renameCategory({ id: category.id, name: "New" });
        expect(renamed).toMatchObject({ success: true, data: { name: "New" } });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");

        const missing = await renameCategory({ id: MISSING, name: "X" });
        expect(missing).toEqual({ success: false, error: "Category not found" });
      }));

    it("returns a generic error when a write fails unexpectedly", () =>
      withTestDb(async (db) => {
        vi.spyOn(db, "insert").mockImplementationOnce(() => {
          throw new Error("connection lost with secret details");
        });
        const result = await createCategoryAction({ name: "X" });
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
        vi.restoreAllMocks();
      }));

    it("deleteCategory refuses while skills exist, naming the count", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        for (const name of ["Next.js", "React", "Vue"]) {
          await createSkill(repoSkill(category.id, name));
        }
        const result = await deleteCategory(category.id);
        expect(result).toEqual({
          success: false,
          error: "Move or delete the 3 skills in Frameworks first",
        });
        expect((await snapshot(db)).categories).toHaveLength(1);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("deleteCategory uses the singular for one skill", () =>
      withTestDb(async () => {
        const category = await createCategory("Frameworks");
        await createSkill(repoSkill(category.id, "React"));
        const result = await deleteCategory(category.id);
        expect(result).toEqual({
          success: false,
          error: "Move or delete the 1 skill in Frameworks first",
        });
      }));

    it("deleteCategory removes an empty category and revalidates", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Empty");
        await expect(deleteCategory(category.id)).resolves.toEqual({
          success: true,
          data: undefined,
        });
        expect((await snapshot(db)).categories).toEqual([]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("deleteCategory reports an unknown or malformed id", () =>
      withTestDb(async () => {
        expect(await deleteCategory(MISSING)).toEqual({
          success: false,
          error: "Category not found",
        });
        expect((await deleteCategory("nope")).success).toBe(false);
      }));

    it("deleteCategory handles a restrict violation raised by a concurrent insert", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        vi.spyOn(db, "delete").mockImplementationOnce(() => {
          throw Object.assign(new Error("fk"), { code: "23001" });
        });
        const result = await deleteCategory(category.id);
        expect(result).toEqual({
          success: false,
          error: "Move or delete the skills in Frameworks first",
        });
        vi.restoreAllMocks();
      }));

    it("reorderCategories applies a valid order and revalidates", () =>
      withTestDb(async () => {
        const a = await createCategory("A");
        const b = await createCategory("B");
        await expect(reorderCategories([b.id, a.id])).resolves.toMatchObject({ success: true });
        expect((await listSkillsByCategory()).map((g) => g.category.name)).toEqual(["B", "A"]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("reorderCategories rejects ids that are not exactly the current set", () =>
      withTestDb(async () => {
        const a = await createCategory("A");
        await createCategory("B");
        const result = await reorderCategories([a.id]);
        expect(result.success).toBe(false);
        expect((await reorderCategories("nope")).success).toBe(false);
        expect((await listSkillsByCategory()).map((g) => g.category.name)).toEqual(["A", "B"]);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));
  });

  describe("skills", () => {
    it("creates a skill with an icon slug and revalidates", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        const result = await createSkillAction({
          categoryId: category.id,
          name: "React",
          iconSlug: "react",
          url: "https://react.dev",
          note: "UI",
        });
        expect(result).toMatchObject({ success: true, data: { name: "React", iconSlug: "react" } });
        expect((await snapshot(db)).skills).toHaveLength(1);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("creates a skill with an uploaded icon image", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        const icon = await insertMedia(db);
        const result = await createSkillAction({
          categoryId: category.id,
          name: "Custom",
          iconMediaId: icon.id,
        });
        expect(result).toMatchObject({ success: true, data: { iconMediaId: icon.id } });
      }));

    it("rejects a skill with both iconSlug and iconMediaId", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        const icon = await insertMedia(db);
        const result = await createSkillAction({
          categoryId: category.id,
          name: "React",
          iconSlug: "react",
          iconMediaId: icon.id,
        });
        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result)).toHaveProperty("iconMediaId");
        expect((await snapshot(db)).skills).toEqual([]);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects an unknown icon slug, a missing category and bad media together", () =>
      withTestDb(async (db) => {
        const pending = await insertMedia(db, { finalizedAt: null });
        const result = await createSkillAction({
          categoryId: MISSING,
          name: "React",
          iconSlug: "not-a-real-icon",
        });
        expect(Object.keys(fieldErrorsOf(result)).sort()).toEqual(["categoryId", "iconSlug"]);

        const category = await createCategory("Frameworks");
        const pendingResult = await createSkillAction({
          categoryId: category.id,
          name: "React",
          iconMediaId: pending.id,
        });
        expect(Object.keys(fieldErrorsOf(pendingResult))).toEqual(["iconMediaId"]);
        expect((await snapshot(db)).skills).toEqual([]);
      }));

    it("rejects a non-https link", () =>
      withTestDb(async () => {
        const category = await createCategory("Frameworks");
        const result = await createSkillAction({
          categoryId: category.id,
          name: "React",
          url: "http://react.dev",
        });
        expect(Object.keys(fieldErrorsOf(result))).toEqual(["url"]);
      }));

    it("returns a friendly error when a referenced row disappears mid-write", () =>
      withTestDb(async (db) => {
        const category = await createCategory("Frameworks");
        vi.spyOn(db, "insert").mockImplementationOnce(() => {
          throw Object.assign(new Error("fk"), { code: "23503" });
        });
        const result = await createSkillAction({ categoryId: category.id, name: "React" });
        expect(result.success).toBe(false);
        expect((result as { error: string }).error).toMatch(/no longer exists/);
        vi.restoreAllMocks();
      }));

    it("updateSkill moves a skill to the end of another category", () =>
      withTestDb(async () => {
        const a = await createCategory("A");
        const b = await createCategory("B");
        const skill = await createSkill(repoSkill(a.id, "One"));
        await createSkill(repoSkill(b.id, "Two"));

        const result = await updateSkill({ id: skill.id, categoryId: b.id, name: "One" });
        expect(result).toMatchObject({ success: true, data: { categoryId: b.id, position: 1 } });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("updateSkill can clear icon and link fields", () =>
      withTestDb(async () => {
        const category = await createCategory("A");
        const skill = await createSkill({ ...repoSkill(category.id, "One"), iconSlug: "react" });
        const result = await updateSkill({
          id: skill.id,
          categoryId: category.id,
          name: "One",
          iconSlug: "",
        });
        expect(result).toMatchObject({ success: true, data: { iconSlug: null } });
      }));

    it("updateSkill reports an unknown skill and invalid input", () =>
      withTestDb(async () => {
        const category = await createCategory("A");
        const missing = await updateSkill({ id: MISSING, categoryId: category.id, name: "X" });
        expect(missing).toEqual({ success: false, error: "Skill not found" });
        const invalid = await updateSkill({ id: "nope", categoryId: category.id, name: "" });
        expect(Object.keys(fieldErrorsOf(invalid)).sort()).toEqual(["id", "name"]);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("deleteSkill removes the skill and revalidates", () =>
      withTestDb(async (db) => {
        const category = await createCategory("A");
        const skill = await createSkill(repoSkill(category.id, "One"));
        await expect(deleteSkill(skill.id)).resolves.toEqual({ success: true, data: undefined });
        expect((await snapshot(db)).skills).toEqual([]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
        expect((await deleteSkill("nope")).success).toBe(false);
      }));

    it("reorderSkills applies a valid order and rejects a wrong set", () =>
      withTestDb(async () => {
        const category = await createCategory("A");
        const one = await createSkill(repoSkill(category.id, "One"));
        const two = await createSkill(repoSkill(category.id, "Two"));

        await expect(reorderSkills(category.id, [two.id, one.id])).resolves.toMatchObject({
          success: true,
        });
        expect(revalidatePath).toHaveBeenCalledTimes(1);

        const bad = await reorderSkills(category.id, [two.id, two.id]);
        expect(bad.success).toBe(false);
        expect((await reorderSkills("nope", [])).success).toBe(false);
        expect(revalidatePath).toHaveBeenCalledTimes(1);

        const [group] = await listSkillsByCategory();
        expect(group!.skills.map((s) => s.name)).toEqual(["Two", "One"]);
      }));
  });
});
