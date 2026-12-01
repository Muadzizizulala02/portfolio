import { beforeEach, describe, expect, it, vi } from "vitest";
import { toLocalDateValue } from "@/lib/date";
import { addFileToGallery } from "./add-file";

const uploadFile = vi.hoisted(() => vi.fn());
const captureVideoPoster = vi.hoisted(() => vi.fn());
const addGalleryUpload = vi.hoisted(() => vi.fn());

vi.mock("@/features/media/upload-file", () => ({ uploadFile }));
vi.mock("./video-poster", () => ({ captureVideoPoster }));
vi.mock("./actions", () => ({ addGalleryUpload }));

const photo = new File(["p"], "a.png", { type: "image/png" });
const clip = new File(["v"], "a.mp4", { type: "video/mp4" });
const poster = new File(["j"], "poster.jpg", { type: "image/jpeg" });

describe("addFileToGallery", () => {
  beforeEach(() => {
    uploadFile.mockReset().mockImplementation(async (kind: string) => ({ id: `${kind}-id` }));
    captureVideoPoster.mockReset().mockResolvedValue(poster);
    addGalleryUpload.mockReset().mockResolvedValue({ success: true, data: { id: "item" } });
  });

  const added = (mediaId: string, thumbnailMediaId: string | null) => ({
    mediaId,
    thumbnailMediaId,
    albumId: null as string | null,
    date: toLocalDateValue(new Date()),
  });

  it("uploads a photo once and adds it dated today", async () => {
    await addFileToGallery(photo, null);

    expect(uploadFile.mock.calls).toEqual([["image", photo]]);
    expect(captureVideoPoster).not.toHaveBeenCalled();
    expect(addGalleryUpload).toHaveBeenCalledWith(added("image-id", null));
  });

  it("uploads a video, then its poster, and adds both", async () => {
    await addFileToGallery(clip, null);

    expect(uploadFile.mock.calls).toEqual([
      ["video", clip],
      ["image", poster],
    ]);
    expect(addGalleryUpload).toHaveBeenCalledWith(added("video-id", "image-id"));
  });

  it("adds the video without a thumbnail when no frame is captured", async () => {
    captureVideoPoster.mockResolvedValue(null);

    await addFileToGallery(clip, null);

    expect(addGalleryUpload).toHaveBeenCalledWith(added("video-id", null));
  });

  it("adds the video without a thumbnail when the poster upload fails", async () => {
    uploadFile.mockResolvedValueOnce({ id: "video-id" }).mockRejectedValueOnce(new Error("down"));

    await addFileToGallery(clip, null);

    expect(addGalleryUpload).toHaveBeenCalledWith(added("video-id", null));
  });

  it("stops when the video upload fails", async () => {
    uploadFile.mockRejectedValue(new Error("The video is too large."));

    await expect(addFileToGallery(clip, null)).rejects.toThrow("The video is too large.");
    expect(captureVideoPoster).not.toHaveBeenCalled();
    expect(addGalleryUpload).not.toHaveBeenCalled();
  });

  it("reports a failed save", async () => {
    addGalleryUpload.mockResolvedValue({ success: false, error: "Something went wrong." });

    await expect(addFileToGallery(photo, null)).rejects.toThrow("Something went wrong.");
  });

  it("adds into the chosen album", async () => {
    await addFileToGallery(photo, "album-1");

    expect(addGalleryUpload).toHaveBeenCalledWith({
      ...added("image-id", null),
      albumId: "album-1",
    });
  });
});
