"use client";

import { useId, useState, type ChangeEvent } from "react";
import { finalizeUpload, requestUpload } from "../actions";
import { publicMediaUrl } from "../public-url";
import { UPLOAD_RULES, type Media, type MediaKind } from "../schema";
import { MediaVideo } from "./media-video";

type MediaUploadProps = {
  kind: MediaKind;
  publicBaseUrl: string;
  onUploaded: (media: Media) => void;
  alt?: string;
  label?: string;
  multiple?: boolean;
  maxFiles?: number;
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
  if (media.kind === "video") return <MediaVideo src={url} title="Uploaded video" />;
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

type BatchOptions = Pick<MediaUploadProps, "kind" | "alt" | "onUploaded"> & { maxFiles: number };

function failureText(caught: unknown, file: File, batchSize: number): string {
  const message = caught instanceof Error ? caught.message : GENERIC_ERROR;
  return batchSize > 1 ? `${file.name}: ${message}` : message;
}

function useUploads({ kind, alt, onUploaded, maxFiles }: BatchOptions) {
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [uploaded, setUploaded] = useState<Media>();

  async function uploadOne(file: File, progress: string): Promise<void> {
    const report = (phase: Phase) => setStatus(`${PHASE_TEXT[phase]}${progress}`);
    report("uploading");
    const media = await uploadFile(kind, file, alt, report);
    setUploaded(media);
    onUploaded(media);
  }

  // One at a time, so a large selection does not flood storage and image processing.
  async function upload(files: readonly File[]): Promise<void> {
    if (files.length > maxFiles) {
      setErrors([`You can add ${maxFiles} more. Select fewer files.`]);
      return;
    }
    setErrors([]);
    for (const [index, file] of files.entries()) {
      const progress = files.length > 1 ? ` (${index + 1} of ${files.length})` : "";
      try {
        await uploadOne(file, progress);
      } catch (caught) {
        setErrors((current) => [...current, failureText(caught, file, files.length)]);
      }
    }
    setStatus("");
  }

  return { status, errors, uploaded, upload };
}

export function MediaUpload({
  kind,
  publicBaseUrl,
  onUploaded,
  alt,
  label,
  multiple = false,
  maxFiles = Infinity,
}: MediaUploadProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const { status, errors, uploaded, upload } = useUploads({ kind, alt, onUploaded, maxFiles });
  const busy = status !== "";
  const failed = errors.length > 0;
  const accept = UPLOAD_RULES[kind].types.join(",");

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (files.length === 0) return;
    await upload(files);
    input.value = "";
  }

  return (
    <div className="flex flex-col gap-2" aria-busy={busy}>
      <label htmlFor={inputId}>{label ?? `Upload ${UPLOAD_RULES[kind].label}`}</label>
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={busy}
        aria-describedby={failed ? errorId : undefined}
        aria-invalid={failed ? true : undefined}
        onChange={handleChange}
      />
      <p role="status">{status}</p>
      {failed ? (
        <div id={errorId} role="alert">
          {errors.map((error, index) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      ) : null}
      {uploaded && !multiple ? <Preview media={uploaded} baseUrl={publicBaseUrl} /> : null}
    </div>
  );
}
