import { originalKey, variantKey, type Media } from "./schema";

function pickVariantWidth(variantWidths: readonly number[], wanted?: number): number | undefined {
  const sorted = [...variantWidths].sort((a, b) => a - b);
  if (wanted === undefined) return sorted.at(-1);
  return sorted.find((width) => width >= wanted) ?? sorted.at(-1);
}

export function publicMediaUrl(media: Media, width: number | undefined, baseUrl: string): string {
  const root = baseUrl.replace(/\/+$/, "");
  const variant = media.kind === "image" ? pickVariantWidth(media.variantWidths, width) : undefined;
  const key = variant === undefined ? originalKey(media.id) : variantKey(media.id, variant);
  return `${root}/${key}`;
}
