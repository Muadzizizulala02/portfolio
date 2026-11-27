"use client";

import { useId, useState, type ChangeEvent } from "react";
import { finalizeUpload, requestUpload } from "../actions";
import { publicMediaUrl } from "../public-url";
import { ALLOWED_FILE_TYPES, ALLOWED_IMAGE_TYPES, type Media, type MediaKind } from "../schema";

type MediaUploadProps = {
  kind: MediaKind;
  publicBaseUrl: string;
  onUploaded: (media: Media) => void;
  alt?: string;
  label?: string;
};

type Phase = "idle" | "uploading" | "processing";

const PHASE_TEXT: Record<Phase, string> = {
  idle: "",
  uploading: "Uploading…",
  processing: "Processing…",
};
const PREVIEW_WIDTH = 320;
const GENERIC_ERROR = "Upload failed. Please try again.";

async function putToStorage(uploadUrl: string, file: File): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!response.ok) throw new Error("Could not send the file to storage.");
}

async function uploadFile(
  kind: MediaKind,
  file: File,
  alt: string | undefined,
  setPhase: (phase: Phase) => void,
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

  setPhase("processing");
  const finalized = await finalizeUpload(mediaId, alt);
  if (!finalized.success) throw new Error(finalized.error);
  return finalized.data;
}

function Preview({ media, baseUrl }: { media: Media; baseUrl: string }) {
  const url = publicMediaUrl(media, PREVIEW_WIDTH, baseUrl);
  if (media.kind === "file") {
    return (
      <a href={url} target="_blank" rel="noreferrer">
        View uploaded file
      </a>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={media.alt} width={PREVIEW_WIDTH} className="h-auto max-w-full" />
  );
}

export function MediaUpload({ kind, publicBaseUrl, onUploaded, alt, label }: MediaUploadProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string>();
  const [uploaded, setUploaded] = useState<Media>();
  const accept = (kind === "image" ? ALLOWED_IMAGE_TYPES : ALLOWED_FILE_TYPES).join(",");

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setError(undefined);
    setPhase("uploading");
    try {
      const media = await uploadFile(kind, file, alt, setPhase);
      setUploaded(media);
      onUploaded(media);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : GENERIC_ERROR);
    } finally {
      setPhase("idle");
      input.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2" aria-busy={phase !== "idle"}>
      <label htmlFor={inputId}>
        {label ?? (kind === "image" ? "Upload image" : "Upload file")}
      </label>
      <input
        id={inputId}
        type="file"
        accept={accept}
        disabled={phase !== "idle"}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        onChange={handleChange}
      />
      <p role="status">{PHASE_TEXT[phase]}</p>
      {error ? (
        <p id={errorId} role="alert">
          {error}
        </p>
      ) : null}
      {uploaded ? <Preview media={uploaded} baseUrl={publicBaseUrl} /> : null}
    </div>
  );
}
