import "server-only";
import type { Metadata } from "next";
import { env } from "@/env";
import { SITE_DESCRIPTION } from "./site-copy";

export { SITE_DESCRIPTION };

export const NOT_FOUND_METADATA: Metadata = { title: "Not found", robots: { index: false } };

const trimTrailingSlash = (url: string) => url.replace(/\/+$/, "");

export function siteUrl(): string {
  return trimTrailingSlash(env.SITE_URL);
}

// Reading one env key validates the whole env, so metadata callers fall back instead of throwing.
export function safeSiteUrl(): string | null {
  try {
    return siteUrl();
  } catch {
    return null;
  }
}

export function absoluteUrl(path: string): string | null {
  const base = safeSiteUrl();
  return base ? `${base}${path}` : null;
}

type PageMetadataInput = {
  title: string;
  description?: string;
  path: string;
  publishedAt?: Date;
};

type OpenGraph = NonNullable<Metadata["openGraph"]>;

function openGraphFor(
  base: { title: string; description?: string; url: string },
  publishedAt: Date | undefined,
): OpenGraph {
  return publishedAt
    ? { ...base, type: "article", publishedTime: publishedAt.toISOString() }
    : { ...base, type: "website" };
}

export function pageMetadata({
  title,
  description,
  path,
  publishedAt,
}: PageMetadataInput): Metadata {
  const summary = description?.trim() ? { description: description.trim() } : {};
  const url = absoluteUrl(path) ?? path;
  return {
    title,
    ...summary,
    alternates: { canonical: url },
    openGraph: openGraphFor({ title, ...summary, url }, publishedAt),
    twitter: { card: "summary_large_image", title, ...summary },
  };
}

export function rootMetadata(ownerName: string): Metadata {
  const base = safeSiteUrl();
  return {
    ...(base ? { metadataBase: new URL(base) } : {}),
    title: { default: ownerName, template: `%s · ${ownerName}` },
    description: SITE_DESCRIPTION,
    openGraph: { type: "website", siteName: ownerName },
  };
}
