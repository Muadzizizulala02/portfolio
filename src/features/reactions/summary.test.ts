import { describe, expect, it } from "vitest";
import type { ReactionSummary } from "./schema";
import { applyReaction, isReactionSummary, mergeEmoji } from "./summary";

const base: ReactionSummary = {
  counts: { thumbsup: 0, heart: 2, fire: 0, tada: 0, thinking: 0 },
  mine: ["heart"],
};

describe("applyReaction", () => {
  it("adds and removes without mutating the input", () => {
    const added = applyReaction(base, "thumbsup", true);

    expect(added.mine).toEqual(["thumbsup", "heart"]);
    expect(added.counts.thumbsup).toBe(1);
    expect(applyReaction(added, "thumbsup", false)).toEqual(base);
    expect(base.mine).toEqual(["heart"]);
  });

  it("is a no-op when the state already matches", () => {
    expect(applyReaction(base, "heart", true)).toBe(base);
    expect(applyReaction(base, "fire", false)).toBe(base);
  });
});

describe("mergeEmoji", () => {
  it("takes one emoji from the fresh summary and leaves the rest", () => {
    const fresh: ReactionSummary = {
      counts: { thumbsup: 7, heart: 9, fire: 5, tada: 0, thinking: 0 },
      mine: ["fire"],
    };

    expect(mergeEmoji(base, fresh, "fire")).toEqual({
      counts: { ...base.counts, fire: 5 },
      mine: ["heart", "fire"],
    });
    expect(mergeEmoji(base, fresh, "heart")).toEqual({
      counts: { ...base.counts, heart: 9 },
      mine: [],
    });
  });
});

describe("isReactionSummary", () => {
  it("accepts a well-formed summary", () => {
    expect(isReactionSummary(base)).toBe(true);
  });

  it.each([null, "x", {}, { counts: {}, mine: [] }, { counts: base.counts, mine: "heart" }])(
    "rejects %j",
    (value) => {
      expect(isReactionSummary(value)).toBe(false);
    },
  );
});
