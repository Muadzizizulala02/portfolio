import { originalKey, variantKey, type Media } from "./schema";

function pickVariantWidth(variantWidths: readonly number[], wanted?: number): number | undefined {
  const sorted = [...variantWidths].sort((a, b) => a - b);
  if (wanted === undefined) return sorted.at(-1);
  return sorted.find((width) => width >= wanted) ?? sorted.at(-1);
}

export function publicMediaUrl(media: Media, width: number | undefined, baseUrl: string): string {
  const root = baseUrl.replace(/\/+$/, "");
  if (media.kind !== "image") return `${root}/${originalKey(media.id)}`;
  // Image originals are deleted after processing and must never be linked.
  const variant = pickVariantWidth(media.variantWidths, width);
  return variant === undefined ? "" : `${root}/${variantKey(media.id, variant)}`;
}
