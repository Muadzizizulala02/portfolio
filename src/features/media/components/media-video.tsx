import { FIT_SCREEN_VIDEO } from "@/components/site/fit-screen";

export function MediaVideo({ src, title }: { src: string; title: string }) {
  return (
    <video
      src={src}
      aria-label={title}
      controls
      playsInline
      preload="metadata"
      className={FIT_SCREEN_VIDEO}
    />
  );
}
