import { eq, getTableName, is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { pgErrorCode } from "@/db/errors";
import * as schema from "@/db/schema";
import { posts, profile, projects, reactions, skillCategories, skills } from "@/db/schema";
import { withTestDb } from "@tests/test-db";

const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";
// ON DELETE RESTRICT raises 23001; 23503 is only raised for NO ACTION and for inserts.
const RESTRICT_VIOLATION = "23001";
const FOREIGN_KEY_VIOLATION = "23503";

const profileRow = {
  name: "Ada",
  headline: "Engineer",
  bio: "Bio",
  currentFocus: "Focus",
  contactEmail: "ada@example.com",
};

const projectRow = { slug: "demo", title: "Demo", tagline: "A demo" };

const postRow = { slug: "hello", title: "Hello", excerpt: "Hi", body: "Body" };

const pause = () => new Promise((resolve) => setTimeout(resolve, 5));

async function codeOf(operation: Promise<unknown>): Promise<string | undefined> {
  try {
    await operation;
  } catch (error) {
    return pgErrorCode(error);
  }
  return undefined;
}

describe("database schema", () => {
  // The first withTestDb call in a file migrates a fresh PGlite, which can exceed 5s under coverage.
  it(
    "rejects a second profile row",
    () =>
      withTestDb(async (db) => {
        await db.insert(profile).values({ id: 1, ...profileRow });

        expect(await codeOf(db.insert(profile).values({ id: 2, ...profileRow }))).toBe(
          CHECK_VIOLATION,
        );
      }),
    20_000,
  );

  it("rejects duplicate project slugs", () =>
    withTestDb(async (db) => {
      await db.insert(projects).values(projectRow);

      expect(await codeOf(db.insert(projects).values(projectRow))).toBe(UNIQUE_VIOLATION);
    }));

  it("cascades reactions when a post is deleted", () =>
    withTestDb(async (db) => {
      const [post] = await db.insert(posts).values(postRow).returning();
      await db.insert(reactions).values({
        postId: post!.id,
        visitorId: crypto.randomUUID(),
        emoji: "heart",
      });

      await db.delete(posts).where(eq(posts.id, post!.id));

      expect(await db.select().from(reactions)).toHaveLength(0);
    }));

  it("blocks deleting a skill category that has skills", () =>
    withTestDb(async (db) => {
      const [category] = await db.insert(skillCategories).values({ name: "Languages" }).returning();
      await db.insert(skills).values({ categoryId: category!.id, name: "TypeScript" });

      expect(
        await codeOf(db.delete(skillCategories).where(eq(skillCategories.id, category!.id))),
      ).toBe(RESTRICT_VIOLATION);
    }));

  it("rejects a reaction for a post that does not exist", () =>
    withTestDb(async (db) => {
      const orphan = db
        .insert(reactions)
        .values({ postId: crypto.randomUUID(), visitorId: crypto.randomUUID(), emoji: "fire" });

      expect(await codeOf(orphan)).toBe(FOREIGN_KEY_VIOLATION);
    }));

  it("applies column defaults", () =>
    withTestDb(async (db) => {
      const [project] = await db.insert(projects).values(projectRow).returning();

      expect(project).toMatchObject({ status: "draft", featured: false, position: 0 });
      expect(project!.createdAt).toBeInstanceOf(Date);
    }));

  it("bumps updatedAt when a profile is updated", () =>
    withTestDb(async (db) => {
      const [created] = await db.insert(profile).values(profileRow).returning();
      await pause();

      const [updated] = await db.update(profile).set({ name: "Grace" }).returning();

      expect(updated!.updatedAt.getTime()).toBeGreaterThan(created!.updatedAt.getTime());
    }));

  it("bumps updatedAt when a project is updated", () =>
    withTestDb(async (db) => {
      const [created] = await db.insert(projects).values(projectRow).returning();
      await pause();

      const [updated] = await db.update(projects).set({ title: "Renamed" }).returning();

      expect(updated!.updatedAt.getTime()).toBeGreaterThan(created!.updatedAt.getTime());
    }));

  it("bumps updatedAt when a post is updated", () =>
    withTestDb(async (db) => {
      const [created] = await db.insert(posts).values(postRow).returning();
      await pause();

      const [updated] = await db.update(posts).set({ title: "Renamed" }).returning();

      expect(updated!.updatedAt.getTime()).toBeGreaterThan(created!.updatedAt.getTime());
    }));

  it("points every foreign key at an existing table", () => {
    const tables = Object.values(schema).filter((value) => is(value, PgTable)) as PgTable[];
    const names = new Set<string>(tables.map((table) => getTableName(table)));

    const targets = tables.flatMap((table) =>
      getTableConfig(table).foreignKeys.map((fk) => getTableName(fk.reference().foreignTable)),
    );

    expect(targets.length).toBeGreaterThan(0);
    expect(targets.every((target) => names.has(target))).toBe(true);
  });
});
