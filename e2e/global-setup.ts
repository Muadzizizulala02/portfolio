import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { DATABASE_NAME, E2E_DATABASE_URL, MAINTENANCE_DATABASE_URL } from "./env";
import {
  SEED_POST_SLUG,
  SEED_POST_TITLE,
  SEED_PROJECT_TITLE,
  withClient,
  withE2eDb,
} from "./helpers/db";

const migrateScript = resolve(process.cwd(), "scripts/migrate.mjs");

async function ensureDatabase(): Promise<void> {
  await withClient(MAINTENANCE_DATABASE_URL, async (client) => {
    const existing = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      DATABASE_NAME,
    ]);
    if (existing.rowCount === 0) await client.query(`CREATE DATABASE "${DATABASE_NAME}"`);
  });
}

function migrate(): void {
  execFileSync(process.execPath, [migrateScript], {
    env: {
      ...process.env,
      DATABASE_URL: E2E_DATABASE_URL,
      DATABASE_URL_UNPOOLED: E2E_DATABASE_URL,
    },
    stdio: "pipe",
  });
}

async function resetAndSeed(): Promise<void> {
  await withE2eDb(async (client) => {
    const { rows } = await client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
    );
    const tables = rows.map(({ tablename }) => `"${tablename}"`).join(", ");
    await client.query(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);

    await client.query(
      `INSERT INTO profile (id, name, headline, bio, current_focus, contact_email)
       VALUES (1, 'E2E Owner', 'Builds things for the web', 'Bio for the end-to-end run.', 'Testing', 'owner@example.com')`,
    );
    await client.query(
      `INSERT INTO posts (slug, title, excerpt, body, status, published_at)
       VALUES ($1, $2, 'A seeded post for reactions.', 'Seeded body text.', 'published', now())`,
      [SEED_POST_SLUG, SEED_POST_TITLE],
    );
    await client.query(
      `INSERT INTO projects (slug, title, tagline, status, published_at)
       VALUES ('seeded-project', $1, 'A seeded project.', 'published', now())`,
      [SEED_PROJECT_TITLE],
    );
  });
}

export default async function globalSetup(): Promise<void> {
  await ensureDatabase();
  migrate();
  await resetAndSeed();
  console.log(`e2e database ${DATABASE_NAME} migrated and seeded`);
}
