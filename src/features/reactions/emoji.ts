export const EMOJI = {
  thumbsup: "👍",
  heart: "❤️",
  fire: "🔥",
  tada: "🎉",
  thinking: "🤔",
} as const;

export type Emoji = keyof typeof EMOJI;

export const EMOJI_KEYS = Object.keys(EMOJI) as Emoji[];

export const EMOJI_LABEL: Record<Emoji, string> = {
  thumbsup: "thumbs up",
  heart: "heart",
  fire: "fire",
  tada: "celebration",
  thinking: "thinking",
};
