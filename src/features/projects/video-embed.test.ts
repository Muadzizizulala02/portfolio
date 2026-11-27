import { describe, expect, it } from "vitest";
import { toEmbedUrl } from "./video-embed";

const YOUTUBE_EMBED = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";

describe("toEmbedUrl", () => {
  it.each([
    ["https://youtu.be/dQw4w9WgXcQ?t=5", YOUTUBE_EMBED],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=abc", YOUTUBE_EMBED],
    ["https://youtube.com/watch?v=dQw4w9WgXcQ", YOUTUBE_EMBED],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ", YOUTUBE_EMBED],
    ["https://www.youtube.com/shorts/dQw4w9WgXcQ", YOUTUBE_EMBED],
    ["https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871"],
    ["https://www.vimeo.com/76979871", "https://player.vimeo.com/video/76979871"],
    [
      "https://www.loom.com/share/0123456789abcdef0123456789abcdef",
      "https://www.loom.com/embed/0123456789abcdef0123456789abcdef",
    ],
  ])("maps %s", (input, expected) => {
    expect(toEmbedUrl(input)).toBe(expected);
  });

  it("trims surrounding whitespace", () => {
    expect(toEmbedUrl("  https://youtu.be/dQw4w9WgXcQ  ")).toBe(YOUTUBE_EMBED);
  });

  it.each([
    "https://example.com/video.mp4",
    "not a url",
    "",
    "javascript:alert(1)",
    "ftp://youtu.be/dQw4w9WgXcQ",
    "https://youtu.be/",
    "https://youtu.be/short",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/watch?v=<script>",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://evilyoutube.com/watch?v=dQw4w9WgXcQ",
    "https://vimeo.com/not-a-number",
    "https://vimeo.com/",
    "https://www.loom.com/share/",
    "https://www.loom.com/share/abc/../../x",
    "https://www.loom.com/embed/0123456789abcdef0123456789abcdef",
  ])("rejects %s", (input) => {
    expect(toEmbedUrl(input)).toBeNull();
  });
});
