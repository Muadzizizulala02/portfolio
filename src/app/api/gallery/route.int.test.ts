import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { createAlbum, deleteAlbum } from "@/features/gallery/album-repository";
import * as repository from "@/features/gallery/repository";
import { GET } from "./route";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));

const get = (query: string) => GET(new NextRequest(`https://example.com/api/gallery${query}`));

async function seed(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await repository.insertGalleryItem({
      videoUrl: "https://youtu.be/dQw4w9WgXcQ",
      date: "2026-01-01",
    });
  }
}

describe("GET /api/gallery", () => {
  it("returns a page of views and whether more follow", () =>
    withTestDb(async () => {
      await seed(25);

      const response = await get("?offset=0");
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body.data.items).toHaveLength(24);
      expect(body.data.items[0]).toMatchObject({ content: { type: "embed" } });
      expect(body.data.hasMore).toBe(true);
    }));

  it("returns the rest from an offset", () =>
    withTestDb(async () => {
      await seed(25);

      const body = await (await get("?offset=24")).json();

      expect(body.data.items).toHaveLength(1);
      expect(body.data.hasMore).toBe(false);
    }));

  it.each(["", "?offset=", "?offset=-1", "?offset=1.5", "?offset=abc", "?offset=99999999999"])(
    "rejects %j",
    async (query) => {
      const response = await get(query);

      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ success: false, error: "Invalid offset" });
    },
  );

  it("hides the cause of a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(repository, "listGalleryPage").mockRejectedValueOnce(new Error("secret"));

    const response = await get("?offset=0");

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ success: false, error: "Something went wrong" });
  });

  it("returns only the items of an album", () =>
    withTestDb(async () => {
      const album = await createAlbum("Japan");
      await seed(2);
      await repository.insertGalleryItem({
        videoUrl: "https://youtu.be/dQw4w9WgXcQ",
        date: "2026-01-01",
        albumId: album.id,
      });

      const body = await (await get("?offset=0&album=japan")).json();

      expect(body.data.items).toMatchObject([{ albumId: album.id }]);
    }));

  it.each(["unknown", "emptied", "deleted"])("returns nothing for an %s album", (state) =>
    withTestDb(async () => {
      const album = await createAlbum("Japan");
      await seed(2);
      if (state === "deleted") await deleteAlbum(album.id);
      const slug = state === "unknown" ? "nope" : album.slug;

      const body = await (await get(`?offset=0&album=${slug}`)).json();

      expect(body.data).toEqual({ items: [], hasMore: false });
    }),
  );
});
