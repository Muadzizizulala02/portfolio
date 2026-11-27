"use server";

import { randomUUID } from "node:crypto";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { getStorage } from "@/lib/storage";
import type { ObjectStorage } from "@/lib/storage/types";
import { ProcessingError, processOriginal } from "./finalize";
import { completeMedia, deleteMedia, findMedia, insertPendingMedia } from "./repository";
import {
  finalizeInputSchema,
  mediaPrefix,
  originalKey,
  uploadRequestSchema,
  type Media,
  type UploadRequest,
} from "./schema";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const ALREADY_FINALIZED_ERROR = "This upload was already finalized";

async function discardUpload(mediaId: string, storage: ObjectStorage): Promise<void> {
  try {
    await storage.deletePrefix(mediaPrefix(mediaId));
  } finally {
    await deleteMedia(mediaId);
  }
}

export async function requestUpload(
  input: UploadRequest,
): Promise<ActionResult<{ mediaId: string; uploadUrl: string }>> {
  await requireOwner();
  const parsed = uploadRequestSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const { kind, contentType, bytes } = parsed.data;
  const mediaId = randomUUID();
  const key = originalKey(mediaId);
  try {
    await insertPendingMedia({ id: mediaId, kind, contentType, bytes, key, variantWidths: [] });
  } catch {
    return fail(GENERIC_ERROR);
  }
  try {
    const uploadUrl = await getStorage().createUploadUrl(key, contentType, bytes);
    return ok({ mediaId, uploadUrl });
  } catch {
    await deleteMedia(mediaId).catch(() => undefined);
    return fail("Could not prepare the upload. Please try again.");
  }
}

async function failProcessing(
  pending: Media,
  storage: ObjectStorage,
  error: unknown,
): Promise<ActionResult<never>> {
  // A concurrent finalize may have completed the row; its objects are live and must survive.
  const current = await findMedia(pending.id).catch(() => undefined);
  if (current?.finalizedAt) return fail(ALREADY_FINALIZED_ERROR);
  // Cleanup is best effort: the caller needs the processing error, not a secondary cleanup failure.
  await discardUpload(pending.id, storage).catch(() => undefined);
  return fail(error instanceof ProcessingError ? error.message : GENERIC_ERROR);
}

export async function finalizeUpload(mediaId: string, alt?: string): Promise<ActionResult<Media>> {
  await requireOwner();
  const parsed = finalizeInputSchema.safeParse({ mediaId, alt });
  if (!parsed.success) return failFromZod(parsed.error);

  let pending: Media | undefined;
  try {
    pending = await findMedia(parsed.data.mediaId);
  } catch {
    return fail(GENERIC_ERROR);
  }
  if (!pending) return fail("Media not found");
  if (pending.finalizedAt) return fail(ALREADY_FINALIZED_ERROR);

  const storage = getStorage();
  try {
    const processed = await processOriginal(pending, storage);
    return ok(await completeMedia(pending.id, { ...processed, alt: parsed.data.alt ?? "" }));
  } catch (error) {
    return failProcessing(pending, storage, error);
  }
}
