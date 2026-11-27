import { expect } from "vitest";
import { withTestDb } from "@tests/test-db";
import {
  media,
  projectScreenshots,
  projectSkills,
  projects,
  skillCategories,
  skills,
} from "@/db/schema";
import { createProject, listAllProjects, setProjectStatus } from "@/features/projects/repository";
import type { ParsedProjectInput } from "@/features/projects/schema";

export const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

export type Db = Parameters<Parameters<typeof withTestDb>[0]>[0];

export const input = (overrides: Partial<ParsedProjectInput> = {}): ParsedProjectInput => ({
  slug: "alpha",
  title: "Alpha",
  tagline: "First project",
  body: null,
  githubRepo: null,
  liveUrl: null,
  demoVideoUrl: null,
  thumbnailMediaId: null,
  featured: false,
  skillIds: [],
  screenshots: [],
  ...overrides,
});

export async function insertImage(db: Db) {
  const [row] = await db
    .insert(media)
    .values({
      kind: "image",
      key: `k-${Math.random()}`,
      contentType: "image/png",
      bytes: 1,
      width: 100,
      height: 50,
      variantWidths: [320],
      finalizedAt: new Date(),
    })
    .returning();
  return row!;
}

export async function insertSkills(db: Db) {
  const [frameworks, languages] = await db
    .insert(skillCategories)
    .values([
      { name: "Frameworks", position: 0 },
      { name: "Languages", position: 1 },
    ])
    .returning();
  const [react, next, ts] = await db
    .insert(skills)
    .values([
      { categoryId: frameworks!.id, name: "React", iconSlug: "react", position: 1 },
      { categoryId: frameworks!.id, name: "Next.js", iconSlug: "nextdotjs", position: 0 },
      { categoryId: languages!.id, name: "TypeScript", position: 0 },
    ])
    .returning();
  return { react: react!, next: next!, ts: ts! };
}

export async function publish(slug: string, extra: Partial<ParsedProjectInput> = {}) {
  const created = await createProject(input({ slug, title: slug, ...extra }));
  await setProjectStatus(created.id, "published");
  return created;
}

export async function idsExcept(id: string): Promise<string[]> {
  const all = await listAllProjects();
  return all.filter((project) => project.id !== id).map((project) => project.id);
}

export const snapshot = async (db: Db) => ({
  projects: await db.select().from(projects),
  skills: await db.select().from(projectSkills),
  screenshots: await db.select().from(projectScreenshots),
});

export async function insertMedia(db: Db, overrides: Partial<typeof media.$inferInsert> = {}) {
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

export async function insertSkill(db: Db, name = "React") {
  const [category] = await db
    .insert(skillCategories)
    .values({ name: `Cat ${name}` })
    .returning();
  const [row] = await db.insert(skills).values({ categoryId: category!.id, name }).returning();
  return row!;
}

export function fieldErrorsOf(result: { success: boolean }): Record<string, string[]> {
  const failure = result as { success: false; fieldErrors?: Record<string, string[]> };
  return failure.fieldErrors ?? {};
}

export function dataOf<T>(result: { success: boolean }): T {
  expect(result.success).toBe(true);
  return (result as { success: true; data: T }).data;
}
