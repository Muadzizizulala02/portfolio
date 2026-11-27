import "server-only";
import * as simpleIcons from "simple-icons";

export type IconSummary = { slug: string; title: string; hex: string };
type IconEntry = IconSummary & { path: string; lowerTitle: string };

let index: ReadonlyMap<string, IconEntry> | null = null;

function isIcon(value: unknown): value is simpleIcons.SimpleIcon {
  const v = value as Partial<simpleIcons.SimpleIcon> | null;
  return typeof v?.slug === "string" && typeof v.path === "string" && typeof v.title === "string";
}

function getIndex(): ReadonlyMap<string, IconEntry> {
  if (index) return index;
  const entries = Object.values(simpleIcons)
    .filter(isIcon)
    .map(({ slug, title, hex, path }): [string, IconEntry] => [
      slug,
      { slug, title, hex, path, lowerTitle: title.toLowerCase() },
    ]);
  index = new Map(entries);
  return index;
}

function matchRank(entry: IconEntry, query: string): number {
  if (entry.slug === query || entry.lowerTitle === query) return 0;
  if (entry.slug.startsWith(query) || entry.lowerTitle.startsWith(query)) return 1;
  if (entry.slug.includes(query) || entry.lowerTitle.includes(query)) return 2;
  return -1;
}

export function searchIcons(query: string, limit = 20): IconSummary[] {
  const q = query.trim().toLowerCase();
  if (!q || limit <= 0) return [];
  return [...getIndex().values()]
    .map((entry) => ({ entry, rank: matchRank(entry, q) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.entry.lowerTitle.localeCompare(b.entry.lowerTitle))
    .slice(0, limit)
    .map(({ entry: { slug, title, hex } }) => ({ slug, title, hex }));
}

export function iconSvgPath(slug: string): string | null {
  return getIndex().get(slug)?.path ?? null;
}

export function iconTitle(slug: string): string | null {
  return getIndex().get(slug)?.title ?? null;
}
