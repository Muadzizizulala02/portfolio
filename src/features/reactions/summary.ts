import { EMOJI_KEYS, type Emoji } from "./emoji";
import type { ReactionSummary } from "./schema";

export function applyReaction(
  summary: ReactionSummary,
  emoji: Emoji,
  active: boolean,
): ReactionSummary {
  if (summary.mine.includes(emoji) === active) return summary;
  const mine = active ? [...summary.mine, emoji] : summary.mine.filter((held) => held !== emoji);
  return {
    counts: { ...summary.counts, [emoji]: Math.max(0, summary.counts[emoji] + (active ? 1 : -1)) },
    mine: EMOJI_KEYS.filter((key) => mine.includes(key)),
  };
}

export function mergeEmoji(
  summary: ReactionSummary,
  fresh: ReactionSummary,
  emoji: Emoji,
): ReactionSummary {
  const mine = fresh.mine.includes(emoji)
    ? [...summary.mine, emoji]
    : summary.mine.filter((held) => held !== emoji);
  return {
    counts: { ...summary.counts, [emoji]: fresh.counts[emoji] },
    mine: EMOJI_KEYS.filter((key) => mine.includes(key)),
  };
}

export function isReactionSummary(value: unknown): value is ReactionSummary {
  if (typeof value !== "object" || value === null) return false;
  const { counts, mine } = value as Partial<ReactionSummary>;
  return (
    typeof counts === "object" &&
    counts !== null &&
    EMOJI_KEYS.every((key) => typeof counts[key] === "number") &&
    Array.isArray(mine)
  );
}
