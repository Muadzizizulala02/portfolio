export const POSTER_TIMEOUT_MS = 10_000;

const FRAME_AT_SECONDS = 1;
const JPEG_QUALITY = 0.85;

function drawFrame(video: HTMLVideoElement, done: (poster: File | null) => void): void {
  const { videoWidth: width, videoHeight: height } = video;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!width || !height || !context) return done(null);
  context.drawImage(video, 0, 0, width, height);
  canvas.toBlob(
    (blob) => done(blob ? new File([blob], "poster.jpg", { type: "image/jpeg" }) : null),
    "image/jpeg",
    JPEG_QUALITY,
  );
}

// The server never reads whole videos, so the browser takes the thumbnail before they are gone.
export function captureVideoPoster(file: File): Promise<File | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    let settled = false;
    const done = (poster: File | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      resolve(poster);
    };
    const timer = setTimeout(() => done(null), POSTER_TIMEOUT_MS);
    video.addEventListener("error", () => done(null));
    video.addEventListener("loadedmetadata", () => {
      // The middle of a clip shorter than two seconds; duration can be unknown.
      video.currentTime = Math.min(FRAME_AT_SECONDS, video.duration / 2 || 0);
    });
    video.addEventListener("seeked", () => {
      try {
        drawFrame(video, done);
      } catch {
        done(null);
      }
    });
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
  });
}
