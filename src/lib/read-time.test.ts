import { describe, expect, it } from "vitest";
import { readTimeMinutes } from "./read-time";

describe("readTimeMinutes", () => {
  it("is at least one minute", () => {
    expect(readTimeMinutes("")).toBe(1);
    expect(readTimeMinutes("   \n ")).toBe(1);
  });

  it("rounds up at 200 words per minute", () => {
    expect(readTimeMinutes("word ".repeat(200))).toBe(1);
    expect(readTimeMinutes("word ".repeat(201))).toBe(2);
    expect(readTimeMinutes("word ".repeat(401))).toBe(3);
  });

  it("does not count fence markers or language tags as words", () => {
    const fenced = "```ts\n" + "word ".repeat(200) + "\n```";
    expect(readTimeMinutes(fenced)).toBe(1);
  });
});
