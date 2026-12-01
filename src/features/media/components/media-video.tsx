import { FIT_SCREEN_VIDEO } from "@/components/site/fit-screen";

type MediaVideoProps = { src: string; title: string; poster?: string };

export function MediaVideo({ src, title, poster }: MediaVideoProps) {
  return (
    <video
      src={src}
      poster={poster}
      aria-label={title}
      controls
      playsInline
      preload="metadata"
      className={FIT_SCREEN_VIDEO}
    />
  );
}
