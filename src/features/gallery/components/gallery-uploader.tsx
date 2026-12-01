"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { ALLOWED_IMAGE_TYPES, ALLOWED_VIDEO_TYPES } from "@/features/media/schema";
import { GENERIC_ERROR } from "@/lib/messages";
import { addFileToGallery } from "../add-file";

const ACCEPT = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES].join(",");

function useBatchUpload() {
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // A ref, not `busy`: two drops in the same tick would both see false.
  const inFlight = useRef(false);

  // One at a time, so a large selection does not flood storage and image processing.
  // The album is passed in, so changing the dropdown mid-batch does not split the batch.
  async function upload(files: readonly File[], albumId: string | null): Promise<void> {
    if (inFlight.current || files.length === 0) return;
    inFlight.current = true;
    setBusy(true);
    setErrors([]);
    let added = 0;
    for (const [index, file] of files.entries()) {
      setStatus(`Uploading ${index + 1} of ${files.length}…`);
      try {
        await addFileToGallery(file, albumId);
        added += 1;
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : GENERIC_ERROR;
        setErrors((current) => [...current, `${file.name}: ${message}`]);
      }
    }
    setStatus(`Added ${added} of ${files.length}.`);
    setBusy(false);
    inFlight.current = false;
  }

  return { status, errors, busy, upload };
}

export function GalleryUploader({ albumId }: { albumId: string | null }) {
  const inputId = useId();
  const { status, errors, busy, upload } = useBatchUpload();

  function handleDrop(event: DragEvent): void {
    event.preventDefault();
    void upload(Array.from(event.dataTransfer.files), albumId);
  }

  return (
    <div
      role="group"
      aria-label="Upload area"
      aria-busy={busy}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
      className="flex flex-col gap-3 rounded-lg border-2 border-dashed p-6"
    >
      <label htmlFor={inputId} className="font-medium">
        Add photos or videos
      </label>
      <input
        id={inputId}
        type="file"
        accept={ACCEPT}
        multiple
        disabled={busy}
        onChange={async (event) => {
          const input = event.currentTarget;
          await upload(Array.from(input.files ?? []), albumId);
          input.value = "";
        }}
      />
      <p className="text-sm text-muted">
        Or drop files here. Photos up to 15 MB, MP4 videos up to 100 MB.
      </p>
      <p role="status">{status}</p>
      {errors.length > 0 ? (
        <div role="alert" className="text-sm text-danger">
          {errors.map((error, index) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
