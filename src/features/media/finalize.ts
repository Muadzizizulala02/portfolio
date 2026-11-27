import "server-only";
import { ObjectNotFoundError, type ObjectStorage } from "@/lib/storage/types";
import { processImage } from "./process-image";
import { variantKey, type Media } from "./schema";

const PDF_SIGNATURE = Buffer.from("%PDF-");

export class ProcessingError extends Error {}

export type ProcessedMedia = Pick<Media, "width" | "height" | "variantWidths">;

async function processImageOriginal(
  media: Media,
  original: Buffer,
  storage: ObjectStorage,
): Promise<ProcessedMedia> {
  let processed;
  try {
    processed = await processImage(original);
  } catch {
    throw new ProcessingError("The uploaded file is not a valid image that can be processed.");
  }
  await Promise.all(
    processed.variants.map((variant) =>
      storage.put(variantKey(media.id, variant.width), variant.body, "image/webp"),
    ),
  );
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

export async function processOriginal(
  media: Media,
  storage: ObjectStorage,
): Promise<ProcessedMedia> {
  try {
    const original = await storage.get(media.key);
    return media.kind === "image"
      ? await processImageOriginal(media, original, storage)
      : checkPdf(original);
  } catch (error) {
    if (error instanceof ProcessingError) throw error;
    if (error instanceof ObjectNotFoundError) {
      throw new ProcessingError("The uploaded file was not found. Please upload it again.");
    }
    throw new ProcessingError("Could not process the upload. Please try again.");
  }
}
