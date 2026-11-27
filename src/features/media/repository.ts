import "server-only";
import { eq } from "drizzle-orm";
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

export async function completeMedia(id: string, fields: ProcessedFields): Promise<Media> {
  const [row] = await db.update(media).set(fields).where(eq(media.id, id)).returning();
  if (!row) throw new Error("Media row disappeared during finalize");
  return row;
}

export async function deleteMedia(id: string): Promise<void> {
  await db.delete(media).where(eq(media.id, id));
}
