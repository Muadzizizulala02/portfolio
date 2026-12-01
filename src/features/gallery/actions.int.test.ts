import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MISSING, dataOf, fieldErrorsOf, insertMedia, type Db } from "@tests/shared-fixtures";
import { withTestDb } from "@tests/test-db";
import { galleryItems, media } from "@/db/schema";
import { getStorage } from "@/lib/storage";
import type { MemoryStorage } from "@/lib/storage/memory";
import {
  addGalleryLink,
  addGalleryUpload,
  editGalleryItem,
  moveGalleryItems,
  removeGalleryItem,
} from "./actions";
import { createAlbum } from "./album-repository";
import { listGalleryItems } from "./repository";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());
const findLinkThumbnail = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("./link-thumbnail", () => ({ findLinkThumbnail }));
vi.mock("@/lib/storage", async () => {
  const { memoryStorage } = await import("@/lib/storage/memory");
  const storage = memoryStorage();
  return { getStorage: () => storage };
});

const storage = getStorage() as MemoryStorage;
const LINK = "https://youtu.be/dQw4w9WgXcQ";
const THUMB = "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg";
const NOT_FOUND = "The selected upload was not found. Upload it again.";
const video = { kind: "video", contentType: "video/mp4" } as const;

async function videoWithPoster(db: Db) {
  const file = await insertMedia(db, video);
  const poster = await insertMedia(db);
  for (const { id } of [file, poster]) {
    await storage.put(`media/${id}/original`, Buffer.from("x"), "video/mp4");
  }
  return { file, poster };
}

async function addedVideo(db: Db): Promise<string> {
  const { file, poster } = await videoWithPoster(db);
  const input = { mediaId: file.id, thumbnailMediaId: poster.id };
  return dataOf<{ id: string }>(await addGalleryUpload(input)).id;
}

describe("gallery actions", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
    findLinkThumbnail.mockReset().mockResolvedValue(THUMB);
    await storage.deletePrefix("media/");
  });

  afterEach(() => vi.useRealTimers());

  it.each([
    ["addGalleryUpload", () => addGalleryUpload({ mediaId: MISSING })],
    ["addGalleryLink", () => addGalleryLink({ url: LINK })],
    [
      "editGalleryItem",
      () => editGalleryItem({ id: MISSING, caption: "", date: "2026-01-01", albumId: null }),
    ],
    ["removeGalleryItem", () => removeGalleryItem(MISSING)],
  ])("%s requires the Owner", async (_name, call) => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(call()).rejects.toThrow("NEXT_REDIRECT");
  });

  describe("adding uploads", () => {
    it("saves a photo dated today and revalidates", () =>
      withTestDb(async (db) => {
        const photo = await insertMedia(db);

        dataOf(await addGalleryUpload({ mediaId: photo.id }));

        expect(await listGalleryItems()).toMatchObject([
          { source: "upload", media: { id: photo.id }, thumbnail: null, date: "2026-12-01" },
        ]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("saves a video with its thumbnail and the given date", () =>
      withTestDb(async (db) => {
        const { file, poster } = await videoWithPoster(db);
        const input = { mediaId: file.id, thumbnailMediaId: poster.id, date: "2026-11-30" };

        dataOf(await addGalleryUpload(input));

        expect(await listGalleryItems()).toMatchObject([
          { media: { id: file.id }, thumbnail: { id: poster.id }, date: "2026-11-30" },
        ]);
      }));

    it.each([
      ["a file", { kind: "file" }],
      ["an unfinished upload", { finalizedAt: null }],
      ["a missing upload", null],
    ] as const)("rejects %s", (_name, overrides) =>
      withTestDb(async (db) => {
        const mediaId = overrides ? (await insertMedia(db, overrides)).id : MISSING;

        const result = await addGalleryUpload({ mediaId });

        expect(result).toMatchObject({ success: false, error: NOT_FOUND });
        expect(await listGalleryItems()).toEqual([]);
      }),
    );

    it("rejects a thumbnail that is not an image", () =>
      withTestDb(async (db) => {
        const file = await insertMedia(db, video);
        const other = await insertMedia(db, video);

        const result = await addGalleryUpload({ mediaId: file.id, thumbnailMediaId: other.id });

        expect(result).toMatchObject({
          success: false,
          error: "The selected file is not a valid thumbnail.",
        });
        expect(await listGalleryItems()).toEqual([]);
      }));
  });

  describe("adding links", () => {
    it("stores the link with its caption, date and thumbnail", () =>
      withTestDb(async () => {
        dataOf(await addGalleryLink({ url: LINK, caption: "Clip", date: "2026-10-05" }));

        expect(findLinkThumbnail).toHaveBeenCalledWith(LINK);
        expect(await listGalleryItems()).toMatchObject([
          { source: "link", videoUrl: LINK, caption: "Clip", thumbnailUrl: THUMB },
        ]);
      }));

    it("still adds the link when no thumbnail is found", () =>
      withTestDb(async () => {
        findLinkThumbnail.mockResolvedValue(null);

        dataOf(await addGalleryLink({ url: LINK }));

        expect(await listGalleryItems()).toMatchObject([
          { thumbnailUrl: null, date: "2026-12-01" },
        ]);
      }));

    it("rejects an unsupported link without looking anything up", () =>
      withTestDb(async () => {
        const result = await addGalleryLink({ url: "https://example.com/a.mp4" });

        expect(fieldErrorsOf(result).url).toEqual(["Use a YouTube, Vimeo or Loom link"]);
        expect(findLinkThumbnail).not.toHaveBeenCalled();
      }));
  });

  describe("editing", () => {
    it("changes the caption and date", () =>
      withTestDb(async () => {
        const { id } = dataOf<{ id: string }>(await addGalleryLink({ url: LINK }));

        dataOf(
          await editGalleryItem({ id, caption: "Renamed", date: "2025-01-02", albumId: null }),
        );

        expect(await listGalleryItems()).toMatchObject([
          { caption: "Renamed", date: "2025-01-02" },
        ]);
      }));

    it("reports a missing item and invalid input", () =>
      withTestDb(async () => {
        const input = { id: MISSING, caption: "", date: "2026-01-01", albumId: null };
        expect(await editGalleryItem(input)).toMatchObject({
          success: false,
          error: "Gallery Item not found",
        });
        const invalid = await editGalleryItem({ ...input, date: "" });
        expect(fieldErrorsOf(invalid).date).toEqual(["Enter a valid date"]);
      }));
  });

  describe("removing", () => {
    it("removes the item, its objects and media rows", () =>
      withTestDb(async (db) => {
        const id = await addedVideo(db);

        expect((await removeGalleryItem(id)).success).toBe(true);

        expect(storage.keys()).toEqual([]);
        expect(await db.select().from(galleryItems)).toEqual([]);
        expect(await db.select().from(media)).toEqual([]);
      }));

    it("keeps the item when storage fails, and a retry succeeds", () =>
      withTestDb(async (db) => {
        const id = await addedVideo(db);
        vi.spyOn(storage, "deletePrefix").mockRejectedValueOnce(new Error("down"));

        expect(await removeGalleryItem(id)).toMatchObject({
          success: false,
          error: "Could not delete the files. Please try again.",
        });
        expect(await listGalleryItems()).toHaveLength(1);

        expect((await removeGalleryItem(id)).success).toBe(true);
        expect(storage.keys()).toEqual([]);
        expect(await listGalleryItems()).toEqual([]);
      }));

    it("removes a link without touching storage", () =>
      withTestDb(async () => {
        const { id } = dataOf<{ id: string }>(await addGalleryLink({ url: LINK }));
        const deletePrefix = vi.spyOn(storage, "deletePrefix");

        expect((await removeGalleryItem(id)).success).toBe(true);
        expect(deletePrefix).not.toHaveBeenCalled();
      }));

    it("reports a missing item and an invalid id", () =>
      withTestDb(async () => {
        expect(await removeGalleryItem(MISSING)).toMatchObject({
          success: false,
          error: "Gallery Item not found",
        });
        expect((await removeGalleryItem("nope")).success).toBe(false);
      }));
  });

  describe("albums", () => {
    const GONE = "That album no longer exists. Choose another.";
    const edit = { caption: "", date: "2026-01-01" };
    const addedLink = async (albumId?: string) =>
      dataOf<{ id: string }>(await addGalleryLink({ url: LINK, albumId })).id;
    const albumsOfItems = async () => (await listGalleryItems()).map((item) => item.albumId);

    it("stores the chosen album on uploads and links", () =>
      withTestDb(async (db) => {
        const album = await createAlbum("Japan");
        const photo = await insertMedia(db);

        dataOf(await addGalleryUpload({ mediaId: photo.id, albumId: album.id }));
        await addedLink(album.id);

        expect(await albumsOfItems()).toEqual([album.id, album.id]);
      }));

    it("treats an empty choice as no album", () =>
      withTestDb(async () => {
        await addedLink("");
        expect(await albumsOfItems()).toEqual([null]);
      }));

    it("refuses an album that no longer exists, writing nothing", () =>
      withTestDb(async (db) => {
        const photo = await insertMedia(db);
        const id = await addedLink();
        findLinkThumbnail.mockClear();
        revalidatePath.mockClear();
        const gone = { success: false, error: GONE };

        const upload = await addGalleryUpload({ mediaId: photo.id, albumId: MISSING });
        const link = await addGalleryLink({ url: LINK, albumId: MISSING });
        const edited = await editGalleryItem({ ...edit, id, albumId: MISSING });
        const moved = await moveGalleryItems({ ids: [id], albumId: MISSING });

        for (const result of [upload, link, edited, moved]) expect(result).toMatchObject(gone);
        // Refreshes the page, so a dropdown still offering the album drops it.
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
        expect(findLinkThumbnail).not.toHaveBeenCalled();
        expect(await listGalleryItems()).toMatchObject([{ albumId: null, caption: "" }]);
      }));

    it("moves an item between albums when edited", () =>
      withTestDb(async () => {
        const first = await createAlbum("Japan");
        const second = await createAlbum("Alps");
        const id = await addedLink(first.id);

        dataOf(await editGalleryItem({ ...edit, id, albumId: second.id }));
        expect(await albumsOfItems()).toEqual([second.id]);
        dataOf(await editGalleryItem({ ...edit, id, albumId: "" }));
        expect(await albumsOfItems()).toEqual([null]);
      }));

    it("moves several items at once", () =>
      withTestDb(async () => {
        const album = await createAlbum("Japan");
        const ids = [await addedLink(), await addedLink()];
        revalidatePath.mockClear();

        const result = await moveGalleryItems({ ids, albumId: album.id });

        expect(dataOf(result)).toEqual({ moved: 2 });
        expect(await albumsOfItems()).toEqual([album.id, album.id]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("refuses an empty selection and reports unknown items", () =>
      withTestDb(async () => {
        const empty = await moveGalleryItems({ ids: [], albumId: null });
        expect(fieldErrorsOf(empty).ids).toEqual(["Select at least one item"]);
        expect(await moveGalleryItems({ ids: [MISSING], albumId: null })).toMatchObject({
          success: false,
          error: "Gallery Item not found",
        });
      }));

    it("requires the Owner to move items", async () => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
      await expect(moveGalleryItems({ ids: [MISSING], albumId: null })).rejects.toThrow();
    });
  });
});
