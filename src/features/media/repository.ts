import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { media } from "@/db/schema";
import type { Media } from "./schema";

type NewMedia = typeof media.$inferInsert;
type ProcessedFields = Pick<Media, "width" | "height" | "variantWidths" | "alt">;

export async function insertPendingMedia(values: NewMedia): Promise<Media> {
  const [row] = await db.insert(media).values(values).returning();
  if (!row) throw new Error("Media insert returned no row");
  return row;
}

export async function findMedia(id: string): Promise<Media | undefined> {
  const [row] = await db.select().from(media).where(eq(media.id, id));
  return row;
}

export async function findMediaById(ids: readonly string[]): Promise<Record<string, Media>> {
  if (ids.length === 0) return {};
  const rows = await db
    .select()
    .from(media)
    .where(inArray(media.id, [...new Set(ids)]));
  return Object.fromEntries(rows.map((row) => [row.id, row]));
}

export async function completeMedia(id: string, fields: ProcessedFields): Promise<Media> {
  const [row] = await db
    .update(media)
    .set({ ...fields, finalizedAt: new Date() })
    .where(and(eq(media.id, id), isNull(media.finalizedAt)))
    .returning();
  if (!row) throw new Error("Media row is missing or already finalized");
  return row;
}

// Finalized rows are live content, so only pending rows can be deleted through here.
export async function deleteMedia(id: string): Promise<void> {
  await db.delete(media).where(and(eq(media.id, id), isNull(media.finalizedAt)));
}
