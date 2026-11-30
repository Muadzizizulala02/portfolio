import "server-only";
import { ObjectNotFoundError, type ObjectStorage } from "@/lib/storage/types";
import { processImage, type ProcessedImage } from "./process-image";
import { ProcessingError } from "./processing-error";
import { variantKey, type Media } from "./schema";

const PDF_SIGNATURE = Buffer.from("%PDF-");
// An MP4 opens with a 4-byte box size, then "ftyp" and a 4-byte brand.
const MP4_HEADER_BYTES = 12;

export { ProcessingError };

export type ProcessedMedia = Pick<Media, "width" | "height" | "variantWidths">;

// Every write must settle before the caller may clean up, or a late put would outlive the cleanup.
async function writeVariants(
  media: Media,
  variants: ProcessedImage["variants"],
  storage: ObjectStorage,
): Promise<void> {
  const results = await Promise.allSettled(
    variants.map((variant) =>
      storage.put(variantKey(media.id, variant.width), variant.body, "image/webp"),
    ),
  );
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}

async function processImageOriginal(
  media: Media,
  original: Buffer,
  storage: ObjectStorage,
): Promise<ProcessedMedia> {
  const processed = await processImage(original).catch((error: unknown) => {
    if (error instanceof ProcessingError) throw error;
    throw new ProcessingError("The uploaded file is not a valid image that can be processed.");
  });
  await writeVariants(media, processed.variants, storage);
  // The original keeps its EXIF (including GPS) and its URL is guessable from the public variant URLs.
  await storage.deletePrefix(media.key);
  return {
    width: processed.width,
    height: processed.height,
    variantWidths: processed.variants.map((variant) => variant.width),
  };
}

function checkPdf(original: Buffer): ProcessedMedia {
  if (!original.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)) {
    throw new ProcessingError("The uploaded file is not a valid PDF.");
  }
  return { width: null, height: null, variantWidths: [] };
}

function checkMp4(header: Buffer): ProcessedMedia {
  const boxType = header.toString("latin1", 4, 8);
  const brand = header.toString("latin1", 8, MP4_HEADER_BYTES);
  // QuickTime shares the container layout but most browsers will not play it.
  if (boxType !== "ftyp" || brand === "qt  ") {
    throw new ProcessingError("The uploaded file is not a valid MP4 video.");
  }
  return { width: null, height: null, variantWidths: [] };
}

async function processByKind(media: Media, storage: ObjectStorage): Promise<ProcessedMedia> {
  // Videos are far too large to load into a serverless function, so only the header is read.
  if (media.kind === "video") {
    return checkMp4(await storage.getStart(media.key, MP4_HEADER_BYTES));
  }
  const original = await storage.get(media.key);
  return media.kind === "image"
    ? processImageOriginal(media, original, storage)
    : checkPdf(original);
}

export async function processOriginal(
  media: Media,
  storage: ObjectStorage,
): Promise<ProcessedMedia> {
  try {
    return await processByKind(media, storage);
  } catch (error) {
    if (error instanceof ProcessingError) throw error;
    if (error instanceof ObjectNotFoundError) {
      throw new ProcessingError("The uploaded file was not found. Please upload it again.");
    }
    throw new ProcessingError("Could not process the upload. Please try again.");
  }
}
