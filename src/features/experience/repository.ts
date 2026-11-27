import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { experiences } from "@/db/schema";
import type { Experience, ParsedExperienceInput } from "./schema";

export async function listExperiences(): Promise<Experience[]> {
  return db
    .select()
    .from(experiences)
    .orderBy(sql`${experiences.endDate} desc nulls first`, desc(experiences.startDate));
}

export async function findExperience(id: string): Promise<Experience | null> {
  const [row] = await db.select().from(experiences).where(eq(experiences.id, id));
  return row ?? null;
}

export async function createExperience(input: ParsedExperienceInput): Promise<Experience> {
  const [row] = await db.insert(experiences).values(input).returning();
  if (!row) throw new Error("Experience insert returned no row");
  return row;
}

export async function updateExperience(
  id: string,
  input: ParsedExperienceInput,
): Promise<Experience | null> {
  const [row] = await db.update(experiences).set(input).where(eq(experiences.id, id)).returning();
  return row ?? null;
}

export async function deleteExperience(id: string): Promise<void> {
  await db.delete(experiences).where(eq(experiences.id, id));
}
