import { describe, expect, it, vi } from "vitest";
import { db as clientDb } from "@/db/client";
import { skillCategories } from "@/db/schema";
import { withTestDb } from "@tests/test-db";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

describe("test database", () => {
  it("redirects @/db/client to the migrated test database", () =>
    withTestDb(async (db) => {
      await db.insert(skillCategories).values({ name: "Languages" });

      expect(await clientDb.select().from(skillCategories)).toHaveLength(1);
    }));

  it("truncates all tables between tests", () =>
    withTestDb(async () => {
      expect(await clientDb.select().from(skillCategories)).toHaveLength(0);
    }));
});
