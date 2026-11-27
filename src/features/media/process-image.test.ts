import { crc32 } from "node:zlib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MAX_IMAGE_PIXELS, processImage } from "./process-image";
import { ProcessingError } from "./processing-error";

function solidPng(width: number, height: number): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: "#336699" } })
    .png()
    .toBuffer();
}

async function widthOf(body: Buffer): Promise<number | undefined> {
  return (await sharp(body).metadata()).width;
}

describe("processImage", () => {
  it("creates only widths not exceeding the original", async () => {
    const out = await processImage(await solidPng(1000, 500));
    expect(out.variants.map((v) => v.width)).toEqual([320, 640]);
    expect(out).toMatchObject({ width: 1000, height: 500 });
  });

  it("creates every allowed width for a large image", async () => {
    const out = await processImage(await solidPng(2400, 1200));
    expect(out.variants.map((v) => v.width)).toEqual([320, 640, 1280, 1920]);
  });

  it("includes a variant equal to the original width", async () => {
    const out = await processImage(await solidPng(640, 320));
    expect(out.variants.map((v) => v.width)).toEqual([320, 640]);
  });

  it("keeps a tiny image at its own width", async () => {
    const out = await processImage(await solidPng(200, 100));
    expect(out.variants.map((v) => v.width)).toEqual([200]);
  });

  it("encodes every variant as webp at its declared width", async () => {
    const out = await processImage(await solidPng(1000, 500));
    for (const variant of out.variants) {
      expect((await sharp(variant.body).metadata()).format).toBe("webp");
      expect(await widthOf(variant.body)).toBe(variant.width);
    }
  });

  it("applies EXIF orientation before resizing", async () => {
    const rotated = await sharp({
      create: { width: 400, height: 200, channels: 3, background: "#aa3333" },
    })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    const out = await processImage(rotated);
    expect(out).toMatchObject({ width: 200, height: 400 });
    expect(out.variants.map((v) => v.width)).toEqual([200]);
  });

  it("turns a gif into a static webp", async () => {
    const gif = await sharp({
      create: { width: 500, height: 500, channels: 3, background: "#00aa00" },
    })
      .gif()
      .toBuffer();
    const out = await processImage(gif);
    expect(out.variants.map((v) => v.width)).toEqual([320]);
  });

  it("rejects bytes that are not an image", async () => {
    await expect(processImage(Buffer.from("definitely not an image"))).rejects.toThrow();
  });

  it("rejects an image over the pixel limit before decoding it", async () => {
    const png = await solidPng(8, 8);
    const header = Buffer.from(png);
    header.writeUInt32BE(20_000, 16);
    header.writeUInt32BE(20_000, 20);
    header.writeUInt32BE(crc32(header.subarray(12, 29)), 29);
    expect(20_000 * 20_000).toBeGreaterThan(MAX_IMAGE_PIXELS);
    await expect(processImage(header)).rejects.toBeInstanceOf(ProcessingError);
    await expect(processImage(header)).rejects.toThrow(/megapixel/i);
  });
});
