import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { checkDatabase } from "@/db/health";
import { drizzleConfig } from "@/db/config";
import { withTestDb } from "@tests/test-db";

describe("checkDatabase", () => {
  // The first withTestDb call in a file migrates a fresh PGlite, which can exceed 5s in a parallel suite.
  it(
    "returns true when the database answers",
    () =>
      withTestDb(async (db) => {
        expect(await checkDatabase(db)).toBe(true);
      }),
    20_000,
  );

  it("returns false when the database is unreachable", async () => {
    const pool = new Pool({
      connectionString: "postgres://portfolio:portfolio@127.0.0.1:1/portfolio",
    });
    pool.on("error", vi.fn());

    try {
      expect(await checkDatabase(drizzle(pool, drizzleConfig))).toBe(false);
    } finally {
      await pool.end();
    }
  });

  it("returns false when the query hangs past the timeout", async () => {
    vi.useFakeTimers();
    try {
      const hanging = { execute: () => new Promise<never>(() => {}) };
      const result = checkDatabase(hanging as unknown as Parameters<typeof checkDatabase>[0]);
      await vi.advanceTimersByTimeAsync(2000);

      expect(await result).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
