import { expect } from "vitest";
import type { withTestDb } from "@tests/test-db";
import { media } from "@/db/schema";

export const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

export type Db = Parameters<Parameters<typeof withTestDb>[0]>[0];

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

export function fieldErrorsOf(result: { success: boolean }): Record<string, string[]> {
  const failure = result as { success: false; fieldErrors?: Record<string, string[]> };
  return failure.fieldErrors ?? {};
}

export function dataOf<T>(result: { success: boolean }): T {
  expect(result.success).toBe(true);
  return (result as { success: true; data: T }).data;
}
