import { crc32 } from "node:zlib";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media } from "@/db/schema";
import { getStorage } from "@/lib/storage";
import type { MemoryStorage } from "@/lib/storage/memory";
import { MAX_FILE_BYTES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from "./schema";
import { finalizeUpload, requestUpload } from "./actions";
import * as repository from "./repository";

const requireOwner = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("@/lib/storage", async () => {
  const { memoryStorage } = await import("@/lib/storage/memory");
  const storage = memoryStorage();
  return { getStorage: () => storage };
});

const storage = getStorage() as MemoryStorage;
const PNG_BYTES = 1000;
const MISSING_ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

function solidPng(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: "#336699" } })
    .png()
    .toBuffer();
}

async function startUpload(
  kind: "image" | "file" | "video",
  contentType: string,
  bytes = PNG_BYTES,
): Promise<string> {
  const result = await requestUpload({ kind, contentType, bytes });
  if (!result.success) throw new Error(result.error);
  return result.data.mediaId;
}

async function uploadImage(body: Buffer, contentType = "image/png"): Promise<string> {
  const mediaId = await startUpload("image", contentType, body.length);
  await storage.put(`media/${mediaId}/original`, body, contentType);
  return mediaId;
}

async function rowCount(db: Parameters<Parameters<typeof withTestDb>[0]>[0]): Promise<number> {
  return (await db.select().from(media)).length;
}

describe("media actions", () => {
  beforeEach(async () => {
    requireOwner.mockReset();
    requireOwner.mockResolvedValue({ githubId: "1", name: "Owner" });
    vi.restoreAllMocks();
    await storage.deletePrefix("media/");
  });

  describe("video uploads", () => {
    const mp4 = (brand: string) =>
      Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`), Buffer.alloc(64)]);

    async function uploadVideo(body: Buffer): Promise<string> {
      const mediaId = await startUpload("video", "video/mp4", body.length);
      await storage.put(`media/${mediaId}/original`, body, "video/mp4");
      return mediaId;
    }

    it("allows exactly 100 MB and rejects one byte more", async () => {
      await withTestDb(async () => {
        const request = (bytes: number) =>
          requestUpload({ kind: "video", contentType: "video/mp4", bytes });
        expect((await request(MAX_VIDEO_BYTES)).success).toBe(true);
        expect(await request(MAX_VIDEO_BYTES + 1)).toMatchObject({
          success: false,
          error: expect.stringContaining("100 MB"),
        });
      });
    });

    it("rejects other video types", async () => {
      expect(
        await requestUpload({ kind: "video", contentType: "video/quicktime", bytes: 10 }),
      ).toMatchObject({ success: false, error: expect.stringContaining("video/mp4") });
    });

    it("keeps the original and never downloads the whole video", async () => {
      await withTestDb(async () => {
        const mediaId = await uploadVideo(mp4("isom"));
        const wholeRead = vi.spyOn(storage, "get");

        const result = await finalizeUpload(mediaId);

        expect(result.success).toBe(true);
        expect(wholeRead).not.toHaveBeenCalled();
        expect(storage.keys()).toEqual([`media/${mediaId}/original`]);
      });
    });

    it.each([
      ["a QuickTime file", mp4("qt  ")],
      ["a file that is not a video", Buffer.from("<html><script></script></html>")],
    ])("rejects and discards %s", async (_name, body) => {
      await withTestDb(async (db) => {
        const mediaId = await uploadVideo(body);

        const result = await finalizeUpload(mediaId);

        expect(result).toMatchObject({ success: false, error: expect.stringContaining("MP4") });
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });
  });

  describe("requestUpload validation", () => {
    it("rejects image/heic naming the allowed types", async () => {
      const result = await requestUpload({ kind: "image", contentType: "image/heic", bytes: 10 });
      expect(result.success).toBe(false);
      if (result.success) return;
      expect(result.error).toMatch(/jpeg.*png.*webp.*avif.*gif/);
      expect(result.fieldErrors?.contentType).toBeDefined();
    });

    it("names the allowed types and the limit for an empty content type", async () => {
      const image = await requestUpload({ kind: "image", contentType: "", bytes: 10 });
      const file = await requestUpload({ kind: "file", contentType: "", bytes: 10 });
      expect(image).toMatchObject({
        success: false,
        error: expect.stringMatching(/jpeg.*png.*webp.*avif.*gif.*15 MB/),
      });
      expect(file).toMatchObject({
        success: false,
        error: expect.stringMatching(/application\/pdf.*10 MB/),
      });
    });

    it("names the limit when the type is unsupported", async () => {
      const result = await requestUpload({ kind: "image", contentType: "image/heic", bytes: 10 });
      expect(result).toMatchObject({ error: expect.stringContaining("15 MB") });
    });

    it("allows exactly 15 MB and rejects one byte more for images", async () => {
      await withTestDb(async (db) => {
        const atLimit = await requestUpload({
          kind: "image",
          contentType: "image/png",
          bytes: MAX_IMAGE_BYTES,
        });
        const overLimit = await requestUpload({
          kind: "image",
          contentType: "image/png",
          bytes: MAX_IMAGE_BYTES + 1,
        });
        expect(atLimit.success).toBe(true);
        expect(overLimit).toMatchObject({
          success: false,
          error: expect.stringContaining("15 MB"),
        });
        expect(await rowCount(db)).toBe(1);
      });
    });

    it("allows exactly 10 MB and rejects one byte more for pdfs", async () => {
      await withTestDb(async () => {
        const atLimit = await requestUpload({
          kind: "file",
          contentType: "application/pdf",
          bytes: MAX_FILE_BYTES,
        });
        const overLimit = await requestUpload({
          kind: "file",
          contentType: "application/pdf",
          bytes: MAX_FILE_BYTES + 1,
        });
        expect(atLimit.success).toBe(true);
        expect(overLimit).toMatchObject({
          success: false,
          error: expect.stringContaining("10 MB"),
        });
      });
    });

    it("rejects a 16 MB image and an 11 MB pdf", async () => {
      const mb = 1024 * 1024;
      expect(
        (await requestUpload({ kind: "image", contentType: "image/jpeg", bytes: 16 * mb })).success,
      ).toBe(false);
      expect(
        (await requestUpload({ kind: "file", contentType: "application/pdf", bytes: 11 * mb }))
          .success,
      ).toBe(false);
    });

    it("rejects a pdf declared as an image and an image declared as a file", async () => {
      const asImage = await requestUpload({
        kind: "image",
        contentType: "application/pdf",
        bytes: 10,
      });
      const asFile = await requestUpload({ kind: "file", contentType: "image/png", bytes: 10 });
      expect(asImage.success).toBe(false);
      expect(asFile).toMatchObject({
        success: false,
        error: expect.stringContaining("application/pdf"),
      });
    });

    it("rejects empty, fractional and malformed input", async () => {
      expect(
        (await requestUpload({ kind: "image", contentType: "image/png", bytes: 0 })).success,
      ).toBe(false);
      expect(
        (await requestUpload({ kind: "image", contentType: "image/png", bytes: 1.5 })).success,
      ).toBe(false);
      expect((await requestUpload({ kind: "video" } as never)).success).toBe(false);
    });

    it("requires the owner before anything else", async () => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
      await expect(
        requestUpload({ kind: "image", contentType: "image/png", bytes: 10 }),
      ).rejects.toThrow("NEXT_REDIRECT");
    });
  });

  describe("requestUpload", () => {
    it("inserts a pending row and returns a presigned url", async () => {
      await withTestDb(async (db) => {
        const result = await requestUpload({ kind: "image", contentType: "image/png", bytes: 321 });
        expect(result.success).toBe(true);
        if (!result.success) return;
        const [row] = await db.select().from(media).where(eq(media.id, result.data.mediaId));
        expect(row).toMatchObject({
          kind: "image",
          contentType: "image/png",
          bytes: 321,
          key: `media/${result.data.mediaId}/original`,
          variantWidths: [],
          width: null,
        });
        expect(result.data.uploadUrl).toContain(`media/${result.data.mediaId}/original`);
      });
    });

    it("removes the row and reports a failure when no upload url can be created", async () => {
      await withTestDb(async (db) => {
        vi.spyOn(storage, "createUploadUrl").mockRejectedValue(new Error("storage down"));
        const result = await requestUpload({ kind: "image", contentType: "image/png", bytes: 10 });
        expect(result).toMatchObject({
          success: false,
          error: expect.stringMatching(/try again/i),
        });
        expect(await rowCount(db)).toBe(0);
      });
    });
  });

  describe("finalizeUpload for images", () => {
    it("finalizes an image into a media row with variant widths", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(await solidPng(1000, 500));
        const result = await finalizeUpload(mediaId, "  A blue box ");
        const [row] = await db.select().from(media).where(eq(media.id, mediaId));
        expect(result.success).toBe(true);
        if (!result.success) return;
        expect(result.data).toMatchObject({
          id: mediaId,
          width: 1000,
          height: 500,
          variantWidths: [320, 640],
          alt: "A blue box",
        });
        expect(storage.keys().sort()).toEqual(
          [`media/${mediaId}/320.webp`, `media/${mediaId}/640.webp`].sort(),
        );
        expect(storage.keys()).not.toContain(`media/${mediaId}/original`);
        expect(storage.contentTypeOf(`media/${mediaId}/320.webp`)).toBe("image/webp");
        expect(row?.variantWidths).toEqual([320, 640]);
        expect(row?.finalizedAt).toBeInstanceOf(Date);
      });
    });

    it("defaults alt to an empty string", async () => {
      await withTestDb(async () => {
        const mediaId = await uploadImage(await solidPng(200, 100));
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({ success: true, data: { alt: "", variantWidths: [200] } });
      });
    });

    it("deletes stored objects when processing fails", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(Buffer.from("this is not an image"));
        const deletePrefix = vi.spyOn(storage, "deletePrefix");
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({ success: false, error: expect.stringMatching(/image/i) });
        expect(deletePrefix).toHaveBeenCalledWith(`media/${mediaId}/`);
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });

    it("cleans up when writing a variant fails", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(await solidPng(1000, 500));
        const realPut = storage.put.bind(storage);
        vi.spyOn(storage, "put").mockImplementation(async (key, body, type) => {
          if (key.endsWith("640.webp")) throw new Error("disk full");
          return realPut(key, body, type);
        });
        const result = await finalizeUpload(mediaId);
        expect(result.success).toBe(false);
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });

    it("waits for every variant write before cleaning up after a failure", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(await solidPng(2000, 1000));
        const realPut = storage.put.bind(storage);
        vi.spyOn(storage, "put").mockImplementation(async (key, body, type) => {
          if (key.endsWith("/320.webp")) throw new Error("disk full");
          await new Promise((resolve) => setTimeout(resolve, 50));
          return realPut(key, body, type);
        });
        const result = await finalizeUpload(mediaId);
        await new Promise((resolve) => setTimeout(resolve, 150));
        expect(result.success).toBe(false);
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });

    it("fails cleanly and leaves nothing behind for an image over the pixel limit", async () => {
      await withTestDb(async (db) => {
        const png = Buffer.from(await solidPng(8, 8));
        png.writeUInt32BE(20_000, 16);
        png.writeUInt32BE(20_000, 20);
        png.writeUInt32BE(crc32(png.subarray(12, 29)), 29);
        const mediaId = await uploadImage(png);
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({
          success: false,
          error: expect.stringMatching(/megapixel/i),
        });
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });

    it("keeps a finalized image intact when two finalize calls race", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(await solidPng(1000, 500));
        const results = await Promise.all([finalizeUpload(mediaId), finalizeUpload(mediaId)]);
        expect(results.some((result) => result.success)).toBe(true);
        const [row] = await db.select().from(media).where(eq(media.id, mediaId));
        expect(row?.finalizedAt).toBeInstanceOf(Date);
        expect(storage.keys().sort()).toEqual([
          `media/${mediaId}/320.webp`,
          `media/${mediaId}/640.webp`,
        ]);
      });
    });

    it("fails when the original was never uploaded and drops the pending row", async () => {
      await withTestDb(async (db) => {
        const mediaId = await startUpload("image", "image/png");
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({
          success: false,
          error: expect.stringMatching(/not found|upload/i),
        });
        expect(await rowCount(db)).toBe(0);
      });
    });

    it("refuses to finalize an already finalized image without touching it", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(await solidPng(1000, 500));
        await finalizeUpload(mediaId);
        const again = await finalizeUpload(mediaId, "new alt");
        expect(again).toMatchObject({ success: false, error: expect.stringMatching(/already/i) });
        expect(await rowCount(db)).toBe(1);
        expect(storage.keys()).toContain(`media/${mediaId}/320.webp`);
      });
    });
  });

  describe("finalizeUpload for files", () => {
    it("finalizes a pdf", async () => {
      await withTestDb(async () => {
        const mediaId = await startUpload("file", "application/pdf", 20);
        await storage.put(
          `media/${mediaId}/original`,
          Buffer.from("%PDF-1.7 body"),
          "application/pdf",
        );
        const result = await finalizeUpload(mediaId, "Resume");
        expect(result).toMatchObject({
          success: true,
          data: { kind: "file", alt: "Resume", variantWidths: [], width: null },
        });
      });
    });

    it("refuses to re-finalize a finalized pdf and keeps its object and row", async () => {
      await withTestDb(async (db) => {
        const mediaId = await startUpload("file", "application/pdf", 20);
        const key = `media/${mediaId}/original`;
        await storage.put(key, Buffer.from("%PDF-1.7 body"), "application/pdf");
        await finalizeUpload(mediaId, "Resume");
        const deletePrefix = vi.spyOn(storage, "deletePrefix");
        await storage.put(key, Buffer.from("garbage"), "application/pdf");

        const again = await finalizeUpload(mediaId, "Changed");

        expect(again).toMatchObject({ success: false, error: expect.stringMatching(/already/i) });
        expect(deletePrefix).not.toHaveBeenCalled();
        expect(storage.keys()).toEqual([key]);
        const [row] = await db.select().from(media).where(eq(media.id, mediaId));
        expect(row).toMatchObject({ alt: "Resume" });
      });
    });

    it("rejects a file that is not a pdf and cleans up", async () => {
      await withTestDb(async (db) => {
        const mediaId = await startUpload("file", "application/pdf", 20);
        await storage.put(
          `media/${mediaId}/original`,
          Buffer.from("<html>nope</html>"),
          "application/pdf",
        );
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({ success: false, error: expect.stringMatching(/pdf/i) });
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });
  });

  describe("database failures", () => {
    const GENERIC = /something went wrong/i;

    it("fails generically when the pending row cannot be inserted", async () => {
      vi.spyOn(repository, "insertPendingMedia").mockRejectedValue(new Error("db down"));
      const result = await requestUpload({ kind: "image", contentType: "image/png", bytes: 10 });
      expect(result).toMatchObject({ success: false, error: expect.stringMatching(GENERIC) });
    });

    it("still reports the upload url failure when row cleanup fails too", async () => {
      await withTestDb(async () => {
        vi.spyOn(storage, "createUploadUrl").mockRejectedValue(new Error("storage down"));
        vi.spyOn(repository, "deleteMedia").mockRejectedValue(new Error("db down"));
        const result = await requestUpload({ kind: "image", contentType: "image/png", bytes: 10 });
        expect(result).toMatchObject({
          success: false,
          error: expect.stringMatching(/try again/i),
        });
      });
    });

    it("fails generically when the row lookup fails", async () => {
      vi.spyOn(repository, "findMedia").mockRejectedValue(new Error("db down"));
      expect(await finalizeUpload(MISSING_ID)).toMatchObject({
        success: false,
        error: expect.stringMatching(GENERIC),
      });
    });

    it("cleans up and fails generically when completing the row fails", async () => {
      await withTestDb(async (db) => {
        const mediaId = await uploadImage(await solidPng(1000, 500));
        vi.spyOn(repository, "completeMedia").mockRejectedValue(new Error("db down"));
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({ success: false, error: expect.stringMatching(GENERIC) });
        expect(storage.keys()).toEqual([]);
        expect(await rowCount(db)).toBe(0);
      });
    });

    it("keeps the processing error when cleanup fails", async () => {
      await withTestDb(async () => {
        const mediaId = await uploadImage(Buffer.from("not an image"));
        vi.spyOn(repository, "deleteMedia").mockRejectedValue(new Error("db down"));
        vi.spyOn(storage, "deletePrefix").mockRejectedValue(new Error("storage down"));
        const result = await finalizeUpload(mediaId);
        expect(result).toMatchObject({ success: false, error: expect.stringMatching(/image/i) });
      });
    });
  });

  describe("finalizeUpload validation", () => {
    it("fails for an unknown media id", async () => {
      await withTestDb(async () => {
        expect(await finalizeUpload(MISSING_ID)).toMatchObject({
          success: false,
          error: expect.stringMatching(/not found/i),
        });
      });
    });

    it("fails for a malformed media id or oversized alt text", async () => {
      expect((await finalizeUpload("nope")).success).toBe(false);
      expect((await finalizeUpload(MISSING_ID, "x".repeat(301))).success).toBe(false);
    });

    it("requires the owner before anything else", async () => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
      await expect(finalizeUpload(MISSING_ID)).rejects.toThrow("NEXT_REDIRECT");
    });
  });
});
