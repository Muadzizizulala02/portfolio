import "server-only";
import { asc, count, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { skillCategories, skills } from "@/db/schema";
import type { ParsedSkillInput, Skill, SkillCategory, SkillGroup } from "./schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const nextCategoryPosition = sql<number>`(select coalesce(max(${skillCategories.position}), -1) + 1 from ${skillCategories})`;

const nextSkillPosition = (categoryId: string) =>
  sql<number>`(select coalesce(max(${skills.position}), -1) + 1 from ${skills} where ${skills.categoryId} = ${categoryId})`;

function isSameIdSet(current: readonly string[], next: readonly string[]): boolean {
  const known = new Set(current);
  return (
    next.length === current.length &&
    new Set(next).size === next.length &&
    next.every((id) => known.has(id))
  );
}

export async function listSkillsByCategory(): Promise<SkillGroup[]> {
  const [categories, allSkills] = await Promise.all([
    db
      .select()
      .from(skillCategories)
      .orderBy(asc(skillCategories.position), asc(skillCategories.name)),
    db.select().from(skills).orderBy(asc(skills.position), asc(skills.name)),
  ]);
  return categories.map((category) => ({
    category,
    skills: allSkills.filter((skill) => skill.categoryId === category.id),
  }));
}

export async function findCategory(id: string): Promise<SkillCategory | null> {
  const [row] = await db.select().from(skillCategories).where(eq(skillCategories.id, id));
  return row ?? null;
}

export async function findSkill(id: string): Promise<Skill | null> {
  const [row] = await db.select().from(skills).where(eq(skills.id, id));
  return row ?? null;
}

export async function countSkillsInCategory(categoryId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(skills)
    .where(eq(skills.categoryId, categoryId));
  return row?.total ?? 0;
}

export async function createCategory(name: string): Promise<SkillCategory> {
  const [row] = await db
    .insert(skillCategories)
    .values({ name, position: nextCategoryPosition })
    .returning();
  if (!row) throw new Error("Category insert returned no row");
  return row;
}

export async function renameCategory(id: string, name: string): Promise<SkillCategory | null> {
  const [row] = await db
    .update(skillCategories)
    .set({ name })
    .where(eq(skillCategories.id, id))
    .returning();
  return row ?? null;
}

export async function deleteCategory(id: string): Promise<void> {
  await db.delete(skillCategories).where(eq(skillCategories.id, id));
}

export async function createSkill(input: ParsedSkillInput): Promise<Skill> {
  const [row] = await db
    .insert(skills)
    .values({ ...input, position: nextSkillPosition(input.categoryId) })
    .returning();
  if (!row) throw new Error("Skill insert returned no row");
  return row;
}

export async function updateSkill(id: string, input: ParsedSkillInput): Promise<Skill | null> {
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(skills).where(eq(skills.id, id));
    if (!existing) return null;
    const position =
      existing.categoryId === input.categoryId
        ? existing.position
        : nextSkillPosition(input.categoryId);
    const [row] = await tx
      .update(skills)
      .set({ ...input, position })
      .where(eq(skills.id, id))
      .returning();
    return row ?? null;
  });
}

export async function deleteSkill(id: string): Promise<void> {
  await db.delete(skills).where(eq(skills.id, id));
}

async function writePositions(
  tx: Tx,
  table: typeof skillCategories | typeof skills,
  ids: readonly string[],
): Promise<void> {
  for (const [position, id] of ids.entries()) {
    await tx.update(table).set({ position }).where(eq(table.id, id));
  }
}

export async function reorderCategories(ids: readonly string[]): Promise<boolean> {
  return db.transaction(async (tx) => {
    const current = await tx.select({ id: skillCategories.id }).from(skillCategories);
    if (
      !isSameIdSet(
        current.map((row) => row.id),
        ids,
      )
    )
      return false;
    await writePositions(tx, skillCategories, ids);
    return true;
  });
}

export async function reorderSkills(categoryId: string, ids: readonly string[]): Promise<boolean> {
  return db.transaction(async (tx) => {
    const current = await tx
      .select({ id: skills.id })
      .from(skills)
      .where(eq(skills.categoryId, categoryId));
    if (
      !isSameIdSet(
        current.map((row) => row.id),
        ids,
      )
    )
      return false;
    await writePositions(tx, skills, ids);
    return true;
  });
}
