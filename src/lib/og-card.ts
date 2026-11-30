import { SITE_DESCRIPTION } from "./site-copy";

export type OgCard = { title: string; subtitle: string; owner: string };

type OgSource = { title: string; subtitle: string };

export const GENERIC_CARD_SUBTITLE = SITE_DESCRIPTION;

const MAX_TITLE = 90;
const MAX_SUBTITLE = 180;

function clip(text: string, max: number): string {
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

// Only already-published data reaches `lookup`; any miss (unknown slug, draft) or failure
// renders the generic site card so nothing about a draft is revealed or fails the share preview.
export async function loadOgCard(
  lookup: () => Promise<OgSource | null>,
  owner: string,
): Promise<OgCard> {
  const source = await lookup().catch(() => null);
  if (!source) return { title: owner, subtitle: GENERIC_CARD_SUBTITLE, owner };
  return {
    title: clip(source.title, MAX_TITLE),
    subtitle: clip(source.subtitle, MAX_SUBTITLE),
    owner,
  };
}
