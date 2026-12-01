import { describe, expect, it, vi } from "vitest";
import { MISSING } from "@tests/shared-fixtures";
import { withTestDb } from "@tests/test-db";
import {
  createAlbum,
  deleteAlbum,
  findAlbum,
  findAlbumBySlug,
  listAlbums,
  listAlbumsWithItems,
  renameAlbum,
  reorderAlbums,
} from "./album-repository";
import { findGalleryItem, insertGalleryItem } from "./repository";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const names = async () => (await listAlbums()).map((album) => album.name);

const addItem = (albumId: string) =>
  insertGalleryItem({ videoUrl: "https://youtu.be/dQw4w9WgXcQ", date: "2026-01-01", albumId });

describe("album repository", () => {
  it("lists albums in creation order, then as reordered", () =>
    withTestDb(async () => {
      const first = await createAlbum("Zoo");
      const second = await createAlbum("Alps");
      expect(await names()).toEqual(["Zoo", "Alps"]);

      expect(await reorderAlbums([second.id, first.id])).toBe(true);

      expect(await names()).toEqual(["Alps", "Zoo"]);
    }));

  it("refuses a reorder that does not match the albums", () =>
    withTestDb(async () => {
      const first = await createAlbum("Zoo");
      await createAlbum("Alps");

      expect(await reorderAlbums([first.id])).toBe(false);
      expect(await names()).toEqual(["Zoo", "Alps"]);
    }));

  it.each([
    [["Japan 2026"], "japan-2026"],
    [["旅行"], "album"],
    [["旅行", "!!!"], "album-2"],
    [["旅行", "!!!", "???"], "album-3"],
    [["Japan 2026", "Japan-2026"], "japan-2026-2"],
  ])("gives %j the address %s", (created, slug) =>
    withTestDb(async () => {
      let last;
      for (const name of created) last = await createAlbum(name);

      expect(last?.slug).toBe(slug);
      expect((await findAlbumBySlug(slug))?.name).toBe(created.at(-1));
    }),
  );

  it("rejects a name that differs only in case", () =>
    withTestDb(async () => {
      await createAlbum("Japan");
      await expect(createAlbum("japan")).rejects.toThrow();
    }));

  it("keeps the address on rename, and reports a missing album", () =>
    withTestDb(async () => {
      const album = await createAlbum("Japan");

      expect(await renameAlbum(album.id, "Nippon")).toEqual({
        id: album.id,
        name: "Nippon",
        slug: "japan",
      });
      expect(await findAlbum(album.id)).toMatchObject({ name: "Nippon" });
      expect(await renameAlbum(MISSING, "Nippon 2")).toBeNull();
      expect(await findAlbum(MISSING)).toBeNull();
      expect(await findAlbumBySlug("nope")).toBeNull();
    }));

  it("lists only albums that hold an item, in order", () =>
    withTestDb(async () => {
      const first = await createAlbum("Zoo");
      await createAlbum("Empty");
      const third = await createAlbum("Alps");
      await addItem(third.id);
      await addItem(first.id);
      await addItem(first.id);

      expect((await listAlbumsWithItems()).map((album) => album.name)).toEqual(["Zoo", "Alps"]);
    }));

  it("keeps the items of a deleted album, with no album", () =>
    withTestDb(async () => {
      const album = await createAlbum("Japan");
      const { id } = await addItem(album.id);

      await deleteAlbum(album.id);

      expect(await listAlbums()).toEqual([]);
      expect(await findGalleryItem(id)).toMatchObject({ albumId: null });
    }));
});
