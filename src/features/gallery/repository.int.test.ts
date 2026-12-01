import { describe, expect, it, vi } from "vitest";
import { insertMedia, type Db } from "@tests/shared-fixtures";
import { withTestDb } from "@tests/test-db";
import { galleryItems, media } from "@/db/schema";
import {
  deleteGalleryItem,
  findGalleryItem,
  insertGalleryItem,
  listGalleryItems,
  listGalleryPage,
  moveGalleryItemsToAlbum,
} from "./repository";
import { createAlbum } from "./album-repository";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const link = (overrides: Partial<typeof galleryItems.$inferInsert> = {}) => ({
  videoUrl: "https://youtu.be/dQw4w9WgXcQ",
  date: "2026-01-01",
  ...overrides,
});

async function upload(db: Db) {
  const file = await insertMedia(db);
  const { id } = await insertGalleryItem({ mediaId: file.id, date: "2026-01-01" });
  return { id, file };
}

describe("gallery repository", () => {
  it("orders by date, then newest added", () =>
    withTestDb(async () => {
      const add = (caption: string, date: string, minute: number) =>
        insertGalleryItem(
          link({ caption, date, createdAt: new Date(Date.UTC(2026, 3, 1, 0, minute)) }),
        );
      await add("first", "2026-01-01", 1);
      await add("second", "2026-03-01", 2);
      await add("third", "2026-03-01", 3);

      const captions = (await listGalleryItems()).map((item) => item.caption);

      expect(captions).toEqual(["third", "second", "first"]);
    }));

  it("pages 24 at a time", () =>
    withTestDb(async () => {
      for (let index = 0; index < 25; index += 1) await insertGalleryItem(link());

      const first = await listGalleryPage(0);
      const second = await listGalleryPage(24);

      expect([first.items.length, first.hasMore]).toEqual([24, true]);
      expect([second.items.length, second.hasMore]).toEqual([1, false]);
    }));

  it("returns upload and link items", () =>
    withTestDb(async (db) => {
      const video = await insertMedia(db, { kind: "video", contentType: "video/mp4" });
      const poster = await insertMedia(db);
      const uploaded = await insertGalleryItem({
        mediaId: video.id,
        thumbnailMediaId: poster.id,
        date: "2026-01-02",
      });
      const linked = await insertGalleryItem(link({ thumbnailUrl: "https://i.example/a.jpg" }));

      expect(await findGalleryItem(uploaded.id)).toMatchObject({
        source: "upload",
        media: { id: video.id },
        thumbnail: { id: poster.id },
      });
      expect(await findGalleryItem(linked.id)).toMatchObject({
        source: "link",
        videoUrl: "https://youtu.be/dQw4w9WgXcQ",
        thumbnailUrl: "https://i.example/a.jpg",
      });
    }));

  it.each([
    ["both sources", true],
    ["no source", false],
  ])("requires exactly one source: rejects %s", (_name, both) =>
    withTestDb(async (db) => {
      const file = await insertMedia(db);
      const values = both ? link({ mediaId: file.id }) : { date: "2026-01-01" };
      await expect(insertGalleryItem(values)).rejects.toThrow();
    }),
  );

  it("refuses the same media twice", () =>
    withTestDb(async (db) => {
      const { file } = await upload(db);
      await expect(insertGalleryItem({ mediaId: file.id, date: "2026-01-01" })).rejects.toThrow();
    }));

  it("deletes the item and its media rows", () =>
    withTestDb(async (db) => {
      const { id, file } = await upload(db);

      await deleteGalleryItem(id, [file.id]);

      expect(await db.select().from(galleryItems)).toEqual([]);
      expect(await db.select().from(media)).toEqual([]);
    }));

  it("pages only one album", () =>
    withTestDb(async () => {
      const album = await createAlbum("Japan");
      for (let index = 0; index < 25; index += 1) {
        await insertGalleryItem(link({ albumId: album.id }));
      }
      for (let index = 0; index < 3; index += 1) await insertGalleryItem(link());

      const first = await listGalleryPage(0, album.id);
      const second = await listGalleryPage(24, album.id);

      expect([first.items.length, second.items.length, second.hasMore]).toEqual([24, 1, false]);
      const inAlbum = [...first.items, ...second.items].every((item) => item.albumId === album.id);
      expect(inAlbum).toBe(true);
      expect(await listGalleryItems()).toHaveLength(28);
    }));

  it("moves several items into and out of an album", () =>
    withTestDb(async () => {
      const album = await createAlbum("Japan");
      const ids: string[] = [];
      for (let index = 0; index < 3; index += 1) ids.push((await insertGalleryItem(link())).id);
      const inAlbum = async () => (await listGalleryPage(0, album.id)).items.length;

      expect(await moveGalleryItemsToAlbum(ids.slice(0, 2), album.id)).toBe(2);
      expect(await inAlbum()).toBe(2);
      expect(await moveGalleryItemsToAlbum(ids.slice(0, 2), null)).toBe(2);
      expect(await inAlbum()).toBe(0);
      expect(await moveGalleryItemsToAlbum(["6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11"], null)).toBe(0);
    }));
});
