import type { PostCard } from "@/features/posts/schema";

type RssSite = { url: string; title: string; description: string };

const XML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

// XML 1.0 forbids control characters other than tab, LF and CR.
const ILLEGAL_XML_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g;

function escapeXml(value: string): string {
  return value.replace(ILLEGAL_XML_CHARS, "").replace(/[&<>"']/g, (char) => XML_ENTITIES[char]!);
}

function buildItem(post: PostCard, baseUrl: string): string {
  const link = escapeXml(`${baseUrl}/blog/${encodeURIComponent(post.slug)}`);
  return [
    "<item>",
    `<title>${escapeXml(post.title)}</title>`,
    `<link>${link}</link>`,
    `<guid isPermaLink="true">${link}</guid>`,
    `<pubDate>${post.publishedAt.toUTCString()}</pubDate>`,
    `<description>${escapeXml(post.excerpt)}</description>`,
    "</item>",
  ].join("");
}

function newestDate(posts: readonly PostCard[], fallback: Date): Date {
  return posts.reduce<Date>(
    (latest, post) => (post.publishedAt > latest ? post.publishedAt : latest),
    posts[0]?.publishedAt ?? fallback,
  );
}

export function buildRss(posts: readonly PostCard[], site: RssSite, now = new Date()): string {
  const baseUrl = site.url.replace(/\/+$/, "");
  const channel = [
    `<title>${escapeXml(site.title)}</title>`,
    `<link>${escapeXml(baseUrl)}</link>`,
    `<description>${escapeXml(site.description)}</description>`,
    `<lastBuildDate>${newestDate(posts, now).toUTCString()}</lastBuildDate>`,
    `<atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml"/>`,
    ...posts.map((post) => buildItem(post, baseUrl)),
  ].join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>${channel}</channel></rss>`;
}
