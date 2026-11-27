import "server-only";
import { ObjectNotFoundError, type ObjectStorage } from "@/lib/storage/types";
import { processImage, type ProcessedImage } from "./process-image";
import { ProcessingError } from "./processing-error";
import { variantKey, type Media } from "./schema";

const PDF_SIGNATURE = Buffer.from("%PDF-");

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
