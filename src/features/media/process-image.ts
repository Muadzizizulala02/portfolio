import "server-only";
import sharp, { type Sharp } from "sharp";
import { ProcessingError } from "./processing-error";
import { IMAGE_VARIANT_WIDTHS } from "./schema";

const WEBP_QUALITY = 80;
const MEGAPIXEL = 1_000_000;
export const MAX_IMAGE_PIXELS = 50 * MEGAPIXEL;
const SWAPPED_ORIENTATIONS = new Set([5, 6, 7, 8]);

export type ProcessedImage = {
  width: number;
  height: number;
  variants: { width: number; body: Buffer }[];
};

const PIXEL_LIMIT_MESSAGE = /pixel limit/i;

// sharp enforces the limit from the header and again while decoding.
function openImage(input: Buffer): Sharp {
  return sharp(input, { limitInputPixels: MAX_IMAGE_PIXELS });
}

async function orientedSize(input: Buffer): Promise<{ width: number; height: number }> {
  const { width, height, orientation } = await openImage(input).metadata();
  if (!width || !height) throw new Error("Could not read image dimensions");
  return orientation && SWAPPED_ORIENTATIONS.has(orientation)
    ? { width: height, height: width }
    : { width, height };
}

function variantWidthsFor(originalWidth: number): number[] {
  const fitting = IMAGE_VARIANT_WIDTHS.filter((width) => width <= originalWidth);
  return fitting.length > 0 ? fitting : [originalWidth];
}

// Variants are built one at a time so a single upload never holds several full decodes in memory.
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  try {
    return await buildVariants(input);
  } catch (error) {
    if (error instanceof Error && PIXEL_LIMIT_MESSAGE.test(error.message)) {
      throw new ProcessingError(
        `The image is too large. The limit is ${MAX_IMAGE_PIXELS / MEGAPIXEL} megapixels.`,
      );
    }
    throw error;
  }
}

async function buildVariants(input: Buffer): Promise<ProcessedImage> {
  const size = await orientedSize(input);
  const variants: ProcessedImage["variants"] = [];
  for (const width of variantWidthsFor(size.width)) {
    const body = await openImage(input)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    variants.push({ width, body });
  }
  return { ...size, variants };
}
