import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media } from "@/db/schema";
import { findMediaById } from "./repository";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

describe("findMediaById", () => {
  it("returns a map of the existing rows and skips unknown or repeated ids", () =>
    withTestDb(async (db) => {
      const [row] = await db
        .insert(media)
        .values({ kind: "image", key: "a", contentType: "image/png", bytes: 1 })
        .returning();
      const found = await findMediaById([row!.id, row!.id, "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11"]);
      expect(Object.keys(found)).toEqual([row!.id]);
    }));

  it("returns an empty map without querying for no ids", () =>
    withTestDb(async () => {
      await expect(findMediaById([])).resolves.toEqual({});
    }));
});
