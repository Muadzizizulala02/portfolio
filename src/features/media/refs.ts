import "server-only";
import { findMedia } from "./repository";
import type { MediaKind } from "./schema";

export async function findMediaRefError(
  mediaId: string | null | undefined,
  kind: MediaKind,
  noun: string,
): Promise<string | null> {
  if (!mediaId) return null;
  const row = await findMedia(mediaId);
  if (!row || !row.finalizedAt) return `The selected ${noun} was not found. Upload it again.`;
  if (row.kind !== kind) return `The selected file is not a valid ${noun}.`;
  return null;
}
