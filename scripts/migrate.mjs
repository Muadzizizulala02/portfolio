import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

// Neon's pooled URL (DATABASE_URL) is meant for the running app; migrations need the direct connection.
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!connectionString) {
  console.error("Neither DATABASE_URL_UNPOOLED nor DATABASE_URL is set; cannot run migrations.");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString });

try {
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  console.log("Migrations applied.");
} catch (error) {
  console.error("Migration failed:", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
