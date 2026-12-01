import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findLinkThumbnail } from "./link-thumbnail";

const VIMEO = "https://vimeo.com/76979871";
const LOOM = "https://www.loom.com/share/0123456789abcdef0123456789abcdef";
const THUMB = "https://cdn.example.com/thumb.jpg";

const fetchMock = vi.fn();
const answer = (body: unknown, ok = true) => ({ ok, json: async () => body });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});

afterEach(() => vi.unstubAllGlobals());

describe("findLinkThumbnail", () => {
  it("derives a YouTube thumbnail without a request", async () => {
    expect(await findLinkThumbnail("https://youtu.be/dQw4w9WgXcQ")).toBe(
      "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [VIMEO, "https://vimeo.com/api/oembed.json?url="],
    [LOOM, "https://www.loom.com/v1/oembed?url="],
  ])("asks the provider about %s", async (link, endpoint) => {
    fetchMock.mockResolvedValue(answer({ thumbnail_url: THUMB }));

    expect(await findLinkThumbnail(link)).toBe(THUMB);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${endpoint}${encodeURIComponent(link)}`);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ["the request fails", () => Promise.reject(new Error("timeout"))],
    ["the status is 404", async () => answer({ thumbnail_url: THUMB }, false)],
    [
      "the body is not JSON",
      async () => ({ ok: true, json: () => Promise.reject(new SyntaxError("bad")) }),
    ],
    ["there is no thumbnail", async () => answer({})],
    ["the thumbnail is not HTTPS", async () => answer({ thumbnail_url: "http://x/a.jpg" })],
    ["the thumbnail is not text", async () => answer({ thumbnail_url: 5 })],
  ])("returns null when %s", async (_name, respond) => {
    fetchMock.mockImplementation(respond);
    expect(await findLinkThumbnail(VIMEO)).toBeNull();
  });

  it("ignores an unsupported link without a request", async () => {
    expect(await findLinkThumbnail("https://example.com/a.mp4")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
