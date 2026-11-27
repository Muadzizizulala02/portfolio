const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com"]);
const LOOM_HOSTS = new Set(["loom.com", "www.loom.com"]);

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{1,20}$/;
const LOOM_ID = /^[A-Za-z0-9]{8,64}$/;

function parseWebUrl(input: string): URL | null {
  const trimmed = input.trim();
  if (!URL.canParse(trimmed)) return null;
  const url = new URL(trimmed);
  return url.protocol === "https:" || url.protocol === "http:" ? url : null;
}

function firstSegments(url: URL): string[] {
  return url.pathname.split("/").filter(Boolean);
}

function youtubeId(url: URL): string | null {
  if (url.hostname === "youtu.be") return firstSegments(url)[0] ?? null;
  if (!YOUTUBE_HOSTS.has(url.hostname)) return null;
  const [first, second] = firstSegments(url);
  if (first === "shorts") return second ?? null;
  return first === "watch" ? url.searchParams.get("v") : null;
}

function embedFor(url: URL): string | null {
  const youtube = youtubeId(url);
  if (youtube) {
    return YOUTUBE_ID.test(youtube) ? `https://www.youtube-nocookie.com/embed/${youtube}` : null;
  }
  const [first, second] = firstSegments(url);
  if (VIMEO_HOSTS.has(url.hostname) && first && VIMEO_ID.test(first)) {
    return `https://player.vimeo.com/video/${first}`;
  }
  if (LOOM_HOSTS.has(url.hostname) && first === "share" && second && LOOM_ID.test(second)) {
    return `https://www.loom.com/embed/${second}`;
  }
  return null;
}

export function toEmbedUrl(url: string): string | null {
  const parsed = parseWebUrl(url);
  return parsed ? embedFor(parsed) : null;
}
