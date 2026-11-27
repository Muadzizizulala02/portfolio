import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { skillCategories, skills } from "@/db/schema";
import {
  countSkillsInCategory,
  createCategory,
  createSkill,
  deleteCategory,
  deleteSkill,
  findCategory,
  findSkill,
  listSkillsByCategory,
  renameCategory,
  reorderCategories,
  reorderSkills,
  updateSkill,
} from "./repository";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

const skillInput = (categoryId: string, name: string) => ({
  categoryId,
  name,
  note: null,
  url: null,
  iconSlug: null,
  iconMediaId: null,
});

describe("skills repository", () => {
  it("lists categories and skills in position order", () =>
    withTestDb(async () => {
      const frameworks = await createCategory("Frameworks");
      const languages = await createCategory("Languages");
      await createSkill(skillInput(frameworks.id, "Next.js"));
      await createSkill(skillInput(frameworks.id, "React"));
      await createSkill(skillInput(languages.id, "TypeScript"));

      const groups = await listSkillsByCategory();
      expect(groups.map((g) => g.category.name)).toEqual(["Frameworks", "Languages"]);
      expect(groups[0]!.skills.map((s) => s.name)).toEqual(["Next.js", "React"]);
      expect(groups[1]!.skills.map((s) => s.name)).toEqual(["TypeScript"]);
    }));

  it("lists a category with no skills", () =>
    withTestDb(async () => {
      await createCategory("Empty");
      const groups = await listSkillsByCategory();
      expect(groups).toHaveLength(1);
      expect(groups[0]!.skills).toEqual([]);
    }));

  it("appends new categories after the last position", () =>
    withTestDb(async (db) => {
      await createCategory("A");
      const b = await createCategory("B");
      expect(b.position).toBe(1);
      await db.delete(skillCategories);
      expect((await createCategory("C")).position).toBe(0);
    }));

  it("renames a category and returns null for an unknown id", () =>
    withTestDb(async () => {
      const category = await createCategory("Old");
      expect((await renameCategory(category.id, "New"))?.name).toBe("New");
      expect(await renameCategory(MISSING, "X")).toBeNull();
    }));

  it("finds categories and skills, and counts skills in a category", () =>
    withTestDb(async () => {
      const category = await createCategory("Frameworks");
      const skill = await createSkill(skillInput(category.id, "React"));
      expect(await findCategory(category.id)).toMatchObject({ name: "Frameworks" });
      expect(await findSkill(skill.id)).toMatchObject({ name: "React" });
      expect(await findCategory(MISSING)).toBeNull();
      expect(await findSkill(MISSING)).toBeNull();
      expect(await countSkillsInCategory(category.id)).toBe(1);
    }));

  it("deletes a category and a skill", () =>
    withTestDb(async (db) => {
      const category = await createCategory("Frameworks");
      const skill = await createSkill(skillInput(category.id, "React"));
      await deleteSkill(skill.id);
      await deleteCategory(category.id);
      expect(await db.select().from(skills)).toEqual([]);
      expect(await db.select().from(skillCategories)).toEqual([]);
    }));

  it("moves a skill to the end of another category when its category changes", () =>
    withTestDb(async () => {
      const a = await createCategory("A");
      const b = await createCategory("B");
      const first = await createSkill(skillInput(a.id, "One"));
      await createSkill(skillInput(b.id, "Two"));
      await createSkill(skillInput(b.id, "Three"));

      const moved = await updateSkill(first.id, skillInput(b.id, "One"));
      expect(moved).toMatchObject({ categoryId: b.id, position: 2 });
      const groups = await listSkillsByCategory();
      expect(groups[1]!.skills.map((s) => s.name)).toEqual(["Two", "Three", "One"]);
    }));

  it("keeps the position when the category is unchanged and returns null for unknown skills", () =>
    withTestDb(async () => {
      const a = await createCategory("A");
      await createSkill(skillInput(a.id, "One"));
      const second = await createSkill(skillInput(a.id, "Two"));
      const updated = await updateSkill(second.id, skillInput(a.id, "Deux"));
      expect(updated).toMatchObject({ name: "Deux", position: 1 });
      expect(await updateSkill(MISSING, skillInput(a.id, "X"))).toBeNull();
    }));

  describe("reordering", () => {
    it("reorderCategories applies the new order", () =>
      withTestDb(async () => {
        const a = await createCategory("A");
        const b = await createCategory("B");
        const c = await createCategory("C");
        await expect(reorderCategories([c.id, a.id, b.id])).resolves.toBe(true);
        const names = (await listSkillsByCategory()).map((g) => g.category.name);
        expect(names).toEqual(["C", "A", "B"]);
      }));

    it.each([
      ["a missing id", (ids: string[]) => ids.slice(1)],
      ["an extra id", (ids: string[]) => [...ids, MISSING]],
      ["a duplicate id", (ids: string[]) => [ids[0]!, ids[0]!]],
    ])("reorderCategories rejects %s and writes nothing", (_label, mutate) =>
      withTestDb(async () => {
        const a = await createCategory("A");
        const b = await createCategory("B");
        await expect(reorderCategories(mutate([b.id, a.id]))).resolves.toBe(false);
        const names = (await listSkillsByCategory()).map((g) => g.category.name);
        expect(names).toEqual(["A", "B"]);
      }),
    );

    it("reorderSkills only touches the given category and rejects foreign or duplicate ids", () =>
      withTestDb(async () => {
        const a = await createCategory("A");
        const b = await createCategory("B");
        const one = await createSkill(skillInput(a.id, "One"));
        const two = await createSkill(skillInput(a.id, "Two"));
        const other = await createSkill(skillInput(b.id, "Other"));

        await expect(reorderSkills(a.id, [two.id, one.id])).resolves.toBe(true);
        await expect(reorderSkills(a.id, [two.id, other.id])).resolves.toBe(false);
        await expect(reorderSkills(a.id, [two.id, two.id])).resolves.toBe(false);

        const groups = await listSkillsByCategory();
        expect(groups[0]!.skills.map((s) => s.name)).toEqual(["Two", "One"]);
        expect(groups[1]!.skills[0]!.position).toBe(0);
      }));
  });
});
