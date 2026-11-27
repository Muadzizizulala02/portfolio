import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media } from "@/db/schema";
import { findMediaRefError } from "./refs";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const finalizedAt = new Date("2026-01-01T00:00:00Z");

describe("findMediaRefError", () => {
  it("accepts a missing reference (null or undefined)", () =>
    withTestDb(async () => {
      await expect(findMediaRefError(null, "image", "icon")).resolves.toBeNull();
      await expect(findMediaRefError(undefined, "image", "icon")).resolves.toBeNull();
    }));

  it("accepts a finalized row of the expected kind", () =>
    withTestDb(async (db) => {
      const [image] = await db
        .insert(media)
        .values({ kind: "image", key: "a", contentType: "image/png", bytes: 1, finalizedAt })
        .returning();
      await expect(findMediaRefError(image!.id, "image", "icon")).resolves.toBeNull();
    }));

  it("reports a missing row and a pending row as not found", () =>
    withTestDb(async (db) => {
      const [pending] = await db
        .insert(media)
        .values({ kind: "image", key: "p", contentType: "image/png", bytes: 1 })
        .returning();
      const expected = "The selected icon was not found. Upload it again.";
      await expect(findMediaRefError(MISSING, "image", "icon")).resolves.toBe(expected);
      await expect(findMediaRefError(pending!.id, "image", "icon")).resolves.toBe(expected);
    }));

  it("reports the wrong kind", () =>
    withTestDb(async (db) => {
      const [image] = await db
        .insert(media)
        .values({ kind: "image", key: "i", contentType: "image/png", bytes: 1, finalizedAt })
        .returning();
      await expect(findMediaRefError(image!.id, "file", "résumé")).resolves.toBe(
        "The selected file is not a valid résumé.",
      );
    }));
});
