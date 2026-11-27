import "server-only";
import sharp from "sharp";
import { IMAGE_VARIANT_WIDTHS } from "./schema";

const WEBP_QUALITY = 80;
const SWAPPED_ORIENTATIONS = new Set([5, 6, 7, 8]);

export type ProcessedImage = {
  width: number;
  height: number;
  variants: { width: number; body: Buffer }[];
};

async function orientedSize(input: Buffer): Promise<{ width: number; height: number }> {
  const { width, height, orientation } = await sharp(input).metadata();
  if (!width || !height) throw new Error("Could not read image dimensions");
  return orientation && SWAPPED_ORIENTATIONS.has(orientation)
    ? { width: height, height: width }
    : { width, height };
}

function variantWidthsFor(originalWidth: number): number[] {
  const fitting = IMAGE_VARIANT_WIDTHS.filter((width) => width <= originalWidth);
  return fitting.length > 0 ? fitting : [originalWidth];
}

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const size = await orientedSize(input);
  const variants = await Promise.all(
    variantWidthsFor(size.width).map(async (width) => ({
      width,
      body: await sharp(input)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer(),
    })),
  );
  return { ...size, variants };
}
