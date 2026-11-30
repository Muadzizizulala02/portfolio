import { describe, expect, it } from "vitest";
import { memoryStorage } from "./memory";
import { ObjectNotFoundError } from "./types";

describe("memoryStorage", () => {
  it("stores and returns bytes", async () => {
    const storage = memoryStorage();
    await storage.put("a/1", Buffer.from("hello"), "text/plain");
    expect((await storage.get("a/1")).toString()).toBe("hello");
    expect(storage.contentTypeOf("a/1")).toBe("text/plain");
  });

  it("throws a typed error for a missing key", async () => {
    await expect(memoryStorage().get("missing")).rejects.toBeInstanceOf(ObjectNotFoundError);
  });

  it("deletes only keys under the prefix", async () => {
    const storage = memoryStorage();
    await storage.put("media/a/original", Buffer.from("1"), "x");
    await storage.put("media/a/320.webp", Buffer.from("2"), "x");
    await storage.put("media/ab/original", Buffer.from("3"), "x");
    await storage.deletePrefix("media/a/");
    expect(storage.keys()).toEqual(["media/ab/original"]);
  });

  it("returns a distinct upload url per key", async () => {
    const storage = memoryStorage();
    const first = await storage.createUploadUrl("k1", "image/png", 1);
    expect(first).toContain("k1");
    expect(first).not.toBe(await storage.createUploadUrl("k2", "image/png", 1));
  });

  it("accepts uploads made to a presigned url", async () => {
    const storage = memoryStorage();
    const url = await storage.createUploadUrl("k1", "image/png", 3);
    await storage.acceptUpload(url, Buffer.from("abc"));
    expect((await storage.get("k1")).toString()).toBe("abc");
    expect(storage.contentTypeOf("k1")).toBe("image/png");
  });
});

describe("memoryStorage getStart", () => {
  it("returns only the first bytes", async () => {
    const storage = memoryStorage();
    await storage.put("a/1", Buffer.from("hello"), "text/plain");
    expect((await storage.getStart("a/1", 2)).toString()).toBe("he");
    await expect(storage.getStart("missing", 2)).rejects.toBeInstanceOf(ObjectNotFoundError);
  });
});
