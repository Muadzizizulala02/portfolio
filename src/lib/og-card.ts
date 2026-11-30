import { isValidSlug } from "./slug";
import { SITE_DESCRIPTION } from "./site-copy";

export type OgCard = { title: string; subtitle: string; owner: string };

export type OgSource = { title: string; subtitle: string };

export type OgResolution =
  { status: "found"; card: OgCard } | { status: "missing" } | { status: "error"; card: OgCard };

export const GENERIC_CARD_SUBTITLE = SITE_DESCRIPTION;

const MAX_TITLE = 90;
const MAX_SUBTITLE = 180;

function clip(text: string, max: number): string {
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function genericCard(owner: string): OgCard {
  return { title: owner, subtitle: GENERIC_CARD_SUBTITLE, owner };
}

// An invalid slug never reaches `lookup`, and `lookup` only sees published data, so an unknown
// slug or a draft is "missing" without revealing anything. Only a failed lookup gets the generic card.
export async function resolveOgCard(
  slug: string,
  lookup: (slug: string) => Promise<OgSource | null>,
  loadOwner: () => Promise<string>,
): Promise<OgResolution> {
  if (!isValidSlug(slug)) return { status: "missing" };
  let source: OgSource | null;
  try {
    source = await lookup(slug);
  } catch {
    return { status: "error", card: genericCard(await loadOwner()) };
  }
  if (!source) return { status: "missing" };
  const owner = await loadOwner();
  return {
    status: "found",
    card: {
      title: clip(source.title, MAX_TITLE),
      subtitle: clip(source.subtitle, MAX_SUBTITLE),
      owner,
    },
  };
}
