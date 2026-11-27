/**
 * In-process Postgres (PGlite) for integration tests. No Docker or server needed.
 *
 * Direct use: `it("...", () => withTestDb(async (db) => { await db.insert(...) }))`
 * Each call gets the migrated database with every table truncated.
 *
 * Redirecting `import { db } from "@/db/client"` in a repository test, at the top of the test file:
 *   vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
 *   it("...", () => withTestDb(async (db) => { seed via db; call the repo, which reads the same data }))
 */
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { getTableName, is, sql } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { PgTable } from "drizzle-orm/pg-core";
import { beforeAll } from "vitest";
import type { AppDb } from "@/db/client";
import { drizzleConfig } from "@/db/config";
import * as schema from "@/db/schema";

type TestDb = PgliteDatabase<typeof schema>;

const SETUP_TIMEOUT_MS = 30_000;

const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));

const tableNames = Object.values(schema).flatMap((value) =>
  is(value, PgTable) ? [`"${getTableName(value)}"`] : [],
);

// One instance per test file: vitest gives every file its own module registry.
let instance: Promise<TestDb> | undefined;

function getTestDb(): Promise<TestDb> {
  instance ??= (async () => {
    const db = drizzle(new PGlite(), drizzleConfig);
    await migrate(db, { migrationsFolder });
    return db;
  })();
  return instance;
}

// Migrating a fresh PGlite can take well over a test's 5s default, so it runs in a hook with its own budget.
beforeAll(getTestDb, SETUP_TIMEOUT_MS);

export async function withTestDb(fn: (db: AppDb) => Promise<void>): Promise<void> {
  const db = await getTestDb();
  await db.execute(sql.raw(`TRUNCATE TABLE ${tableNames.join(", ")} RESTART IDENTITY CASCADE`));
  await fn(db);
}

export async function mockDbClient(): Promise<{ db: AppDb }> {
  return { db: await getTestDb() };
}
