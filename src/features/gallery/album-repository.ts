import "server-only";
import { asc, eq, exists, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { reorderRows } from "@/db/reorder";
import { albums, galleryItems } from "@/db/schema";
import { slugify } from "@/lib/slug";
import type { Album } from "./album-schema";

// A name written entirely in another script, or in symbols, slugifies to nothing.
const FALLBACK_SLUG = "album";

const FIELDS = { id: albums.id, name: albums.name, slug: albums.slug };
const OWNER_ORDER = [asc(albums.position), asc(albums.name)] as const;

const nextPosition = sql<number>`(select coalesce(max(${albums.position}), -1) + 1 from ${albums})`;

export async function listAlbums(): Promise<Album[]> {
  return db
    .select(FIELDS)
    .from(albums)
    .orderBy(...OWNER_ORDER);
}

export async function listAlbumsWithItems(): Promise<Album[]> {
  const holdsAnItem = exists(
    db.select().from(galleryItems).where(eq(galleryItems.albumId, albums.id)),
  );
  return db
    .select(FIELDS)
    .from(albums)
    .where(holdsAnItem)
    .orderBy(...OWNER_ORDER);
}

async function findWhere(condition: SQL): Promise<Album | null> {
  const [row] = await db.select(FIELDS).from(albums).where(condition);
  return row ?? null;
}

export async function findAlbum(id: string): Promise<Album | null> {
  return findWhere(eq(albums.id, id));
}

export async function findAlbumBySlug(slug: string): Promise<Album | null> {
  return findWhere(eq(albums.slug, slug));
}

function freeSlug(name: string, taken: ReadonlySet<string>): string {
  const base = slugify(name) || FALLBACK_SLUG;
  let slug = base;
  for (let suffix = 2; taken.has(slug); suffix += 1) slug = `${base}-${suffix}`;
  return slug;
}

export async function createAlbum(name: string): Promise<Album> {
  const taken = await db.select({ slug: albums.slug }).from(albums);
  const slug = freeSlug(name, new Set(taken.map((row) => row.slug)));
  const [row] = await db
    .insert(albums)
    .values({ name, slug, position: nextPosition })
    .returning(FIELDS);
  if (!row) throw new Error("Album insert returned no row");
  return row;
}

// The slug stays, so links already shared keep working.
export async function renameAlbum(id: string, name: string): Promise<Album | null> {
  const [row] = await db.update(albums).set({ name }).where(eq(albums.id, id)).returning(FIELDS);
  return row ?? null;
}

export async function deleteAlbum(id: string): Promise<void> {
  await db.delete(albums).where(eq(albums.id, id));
}

export async function reorderAlbums(ids: readonly string[]): Promise<boolean> {
  return reorderRows(albums, undefined, ids);
}
