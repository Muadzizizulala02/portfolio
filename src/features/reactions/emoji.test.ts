import { describe, expect, it } from "vitest";
import { reactionEmoji } from "@/db/schema";
import { EMOJI, EMOJI_KEYS, EMOJI_LABEL } from "./emoji";

describe("EMOJI", () => {
  it("matches the database enum values, in order", () => {
    expect(Object.keys(EMOJI)).toEqual([...reactionEmoji.enumValues]);
    expect(EMOJI_KEYS).toEqual([...reactionEmoji.enumValues]);
  });

  it("has the fixed emoji set", () => {
    expect(EMOJI).toEqual({
      thumbsup: "👍",
      heart: "❤️",
      fire: "🔥",
      tada: "🎉",
      thinking: "🤔",
    });
  });

  it("names every emoji for screen readers", () => {
    expect(Object.keys(EMOJI_LABEL)).toEqual(EMOJI_KEYS);
  });
});
