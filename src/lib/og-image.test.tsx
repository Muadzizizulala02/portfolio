import { afterEach, describe, expect, it, vi } from "vitest";
import { OG_SIZE, renderOgImage } from "./og-image";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];
const card = { title: "Why Postgres", subtitle: "A queue", owner: "Ada" };

afterEach(() => vi.unstubAllEnvs());

describe("renderOgImage", () => {
  it("renders a 1200x630 PNG for a card", async () => {
    const response = renderOgImage(card, "no-store");
    expect(response.headers.get("content-type")).toBe("image/png");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 4)]).toEqual(PNG_MAGIC);
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
    expect(OG_SIZE).toEqual({ width: 1200, height: 630 });
  });

  it("replaces the one-year immutable production default with the given Cache-Control", () => {
    vi.stubEnv("NODE_ENV", "production");
    const cache = renderOgImage(card, "public, max-age=0, s-maxage=600").headers.get(
      "cache-control",
    );
    expect(cache).toBe("public, max-age=0, s-maxage=600");
    expect(cache).not.toContain("immutable");
  });
});
