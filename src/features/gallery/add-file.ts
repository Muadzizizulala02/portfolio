import { uploadFile } from "@/features/media/upload-file";
import { toLocalDateValue } from "@/lib/date";
import { addGalleryUpload } from "./actions";
import { captureVideoPoster } from "./video-poster";

// A thumbnail is optional, so no failure here may stop the video being added.
async function uploadPoster(video: File): Promise<string | null> {
  try {
    const poster = await captureVideoPoster(video);
    return poster ? (await uploadFile("image", poster)).id : null;
  } catch {
    return null;
  }
}

export async function addFileToGallery(file: File, albumId: string | null): Promise<void> {
  const kind = file.type.startsWith("video/") ? "video" : "image";
  const media = await uploadFile(kind, file);
  const thumbnailMediaId = kind === "video" ? await uploadPoster(file) : null;
  const added = await addGalleryUpload({
    mediaId: media.id,
    thumbnailMediaId,
    albumId,
    date: toLocalDateValue(new Date()),
  });
  if (!added.success) throw new Error(added.error);
}
