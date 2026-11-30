import { describe, expect, it } from "vitest";
import { OG_SIZE, renderOgImage } from "./og-image";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

describe("renderOgImage", () => {
  it("renders a 1200x630 PNG for a card", async () => {
    const response = renderOgImage({ title: "Why Postgres", subtitle: "A queue", owner: "Ada" });
    expect(response.headers.get("content-type")).toBe("image/png");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect([...bytes.slice(0, 4)]).toEqual(PNG_MAGIC);
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    expect([view.getUint32(16), view.getUint32(20)]).toEqual([1200, 630]);
    expect(OG_SIZE).toEqual({ width: 1200, height: 630 });
  });
});
