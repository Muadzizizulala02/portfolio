import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { galleryItems, media } from "@/db/schema";
import { findMediaById } from "@/features/media/repository";
import type { Media } from "@/features/media/schema";
import { GALLERY_PAGE_SIZE, type GalleryItem } from "./schema";

type Row = typeof galleryItems.$inferSelect;
type NewRow = typeof galleryItems.$inferInsert;

const NEWEST_FIRST = [
  desc(galleryItems.date),
  desc(galleryItems.createdAt),
  desc(galleryItems.id),
] as const;

function toItem(row: Row, files: Record<string, Media>): GalleryItem[] {
  const { id, caption, date, createdAt, albumId, mediaId, thumbnailMediaId, videoUrl } = row;
  const common = { id, caption, date, createdAt, albumId };
  if (videoUrl) {
    return [{ ...common, source: "link", videoUrl, thumbnailUrl: row.thumbnailUrl }];
  }
  const file = mediaId ? files[mediaId] : undefined;
  if (!file) return [];
  const thumbnail = thumbnailMediaId ? (files[thumbnailMediaId] ?? null) : null;
  return [{ ...common, source: "upload", media: file, thumbnail }];
}

async function withMedia(rows: readonly Row[]): Promise<GalleryItem[]> {
  const files = await findMediaById(
    rows.flatMap((row) => [row.mediaId, row.thumbnailMediaId].flatMap((id) => id ?? [])),
  );
  return rows.flatMap((row) => toItem(row, files));
}

export async function listGalleryItems(): Promise<GalleryItem[]> {
  const rows = await db
    .select()
    .from(galleryItems)
    .orderBy(...NEWEST_FIRST);
  return withMedia(rows);
}

export async function listGalleryPage(
  offset: number,
  albumId?: string,
): Promise<{ items: GalleryItem[]; hasMore: boolean }> {
  const rows = await db
    .select()
    .from(galleryItems)
    .where(albumId ? eq(galleryItems.albumId, albumId) : undefined)
    .orderBy(...NEWEST_FIRST)
    .limit(GALLERY_PAGE_SIZE + 1)
    .offset(offset);
  return {
    items: await withMedia(rows.slice(0, GALLERY_PAGE_SIZE)),
    hasMore: rows.length > GALLERY_PAGE_SIZE,
  };
}

export async function findGalleryItem(id: string): Promise<GalleryItem | null> {
  const rows = await db.select().from(galleryItems).where(eq(galleryItems.id, id));
  const [item] = await withMedia(rows);
  return item ?? null;
}

export async function insertGalleryItem(values: NewRow): Promise<{ id: string }> {
  const [row] = await db.insert(galleryItems).values(values).returning();
  if (!row) throw new Error("Gallery Item insert returned no row");
  return row;
}

export async function updateGalleryItem(
  id: string,
  values: { caption: string; date: string; albumId?: string | null },
): Promise<{ id: string } | null> {
  const [row] = await db
    .update(galleryItems)
    .set(values)
    .where(eq(galleryItems.id, id))
    .returning();
  return row ?? null;
}

// The item goes first: it holds the foreign keys to the media rows.
export async function deleteGalleryItem(id: string, mediaIds: readonly string[]): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(galleryItems).where(eq(galleryItems.id, id));
    if (mediaIds.length > 0) {
      await tx.delete(media).where(inArray(media.id, [...mediaIds]));
    }
  });
}

export async function moveGalleryItemsToAlbum(
  ids: readonly string[],
  albumId: string | null,
): Promise<number> {
  const moved = await db
    .update(galleryItems)
    .set({ albumId })
    .where(inArray(galleryItems.id, [...ids]))
    .returning({ id: galleryItems.id });
  return moved.length;
}
