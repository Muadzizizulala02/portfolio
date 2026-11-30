import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { env } from "@/env";
import { drizzleConfig } from "./config";
import type * as schema from "./schema";

export type AppDb = PgDatabase<PgQueryResultHKT, typeof schema>;

// Kept on globalThis so dev-server module reloads reuse one pool instead of leaking connections.
const globalForDb = globalThis as typeof globalThis & {
  portfolioDb?: NodePgDatabase<typeof schema>;
};

const CONNECTION_TIMEOUT_MS = 5000;

function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForDb.portfolioDb) {
    // Without a timeout an unreachable database leaves requests (and the health check) hanging.
    const pool = new Pool({
      connectionString: env.DATABASE_URL,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    });
    // An idle client erroring (e.g. Postgres restarting) is otherwise an uncaught exception that kills the process.
    pool.on("error", (error) => console.error("Idle database client error:", error));
    globalForDb.portfolioDb = drizzle(pool, drizzleConfig);
  }
  return globalForDb.portfolioDb;
}

// The pool is created on first use so importing this module during `next build` needs no env.
export const db: AppDb = new Proxy({} as AppDb, {
  get(_target, property) {
    const instance = getDb();
    const value: unknown = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
