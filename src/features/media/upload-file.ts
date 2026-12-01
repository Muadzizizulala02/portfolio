import { finalizeUpload, requestUpload } from "./actions";
import type { Media, MediaKind } from "./schema";

async function putToStorage(uploadUrl: string, file: File): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error("Could not send the file to storage.");
}

// Browser side of an upload: reserve a URL, send the file straight to storage, then process it.
export async function uploadFile(
  kind: MediaKind,
  file: File,
  alt?: string,
  onPhase?: (phase: "processing") => void,
): Promise<Media> {
  const requested = await requestUpload({ kind, contentType: file.type, bytes: file.size });
  if (!requested.success) throw new Error(requested.error);

  const { mediaId, uploadUrl } = requested.data;
  try {
    await putToStorage(uploadUrl, file);
  } catch (error) {
    // Finalizing a missing original makes the server drop the pending row.
    await finalizeUpload(mediaId).catch(() => undefined);
    throw error;
  }

  onPhase?.("processing");
  const finalized = await finalizeUpload(mediaId, alt);
  if (!finalized.success) throw new Error(finalized.error);
  return finalized.data;
}
