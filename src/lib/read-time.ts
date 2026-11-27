const WORDS_PER_MINUTE = 200;
const FENCE_LINE = /^[ \t]*(?:`{3,}|~{3,}).*$/gm;

export function readTimeMinutes(md: string): number {
  const words = md.replace(FENCE_LINE, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}
