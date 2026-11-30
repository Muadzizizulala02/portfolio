import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { posts } from "@/db/schema";
import { findMediaById } from "@/features/media/repository";
import { renderMarkdown } from "@/lib/markdown";
import { readTimeMinutes } from "@/lib/read-time";
import type {
  ParsedPostInput,
  Post,
  PostCard,
  PostDetail,
  PostEdit,
  PostSummary,
  PublishStatus,
} from "./schema";

function postColumns(input: ParsedPostInput) {
  return {
    slug: input.slug,
    title: input.title,
    excerpt: input.excerpt,
    body: input.body,
    coverMediaId: input.coverMediaId,
  };
}

// The form always resubmits the stored day, so only a different UTC day may replace the exact
// stored time. Null (no date submitted) leaves the stored date alone.
function publishedAtForUpdate(submitted: Date | null) {
  if (!submitted) return undefined;
  const iso = submitted.toISOString();
  return sql`case
    when (${posts.publishedAt} at time zone 'UTC')::date = (${iso}::timestamptz at time zone 'UTC')::date
    then ${posts.publishedAt}
    else ${iso}::timestamptz
  end`;
}

export async function createPost(input: ParsedPostInput): Promise<Post> {
  const values = { ...postColumns(input), publishedAt: input.publishedAt ?? undefined };
  const [row] = await db.insert(posts).values(values).returning();
  if (!row) throw new Error("Post insert returned no row");
  return row;
}

export async function updatePost(id: string, input: ParsedPostInput): Promise<Post | null> {
  const [row] = await db
    .update(posts)
    .set({ ...postColumns(input), publishedAt: publishedAtForUpdate(input.publishedAt) })
    .where(eq(posts.id, id))
    .returning();
  return row ?? null;
}

export async function setPostStatus(id: string, status: PublishStatus): Promise<Post | null> {
  const publishedAt =
    status === "published" ? sql`coalesce(${posts.publishedAt}, now())` : undefined;
  const [row] = await db
    .update(posts)
    .set({ status, publishedAt })
    .where(eq(posts.id, id))
    .returning();
  return row ?? null;
}

export async function findPost(id: string): Promise<Post | null> {
  const [row] = await db.select().from(posts).where(eq(posts.id, id));
  return row ?? null;
}

export async function deletePost(id: string): Promise<void> {
  await db.delete(posts).where(eq(posts.id, id));
}

async function toCards(rows: readonly Post[]): Promise<PostCard[]> {
  const covers = await findMediaById(rows.flatMap((row) => row.coverMediaId ?? []));
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    cover: row.coverMediaId ? (covers[row.coverMediaId] ?? null) : null,
    publishedAt: row.publishedAt ?? row.createdAt,
    readTimeMinutes: readTimeMinutes(row.body),
  }));
}

export async function listPublishedPosts(): Promise<PostCard[]> {
  const rows = await db
    .select()
    .from(posts)
    .where(eq(posts.status, "published"))
    .orderBy(sql`${posts.publishedAt} desc nulls last`, desc(posts.id));
  return toCards(rows);
}

export async function listPublishedPostEntries(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db
    .select({ slug: posts.slug, updatedAt: posts.updatedAt })
    .from(posts)
    .where(eq(posts.status, "published"))
    .orderBy(sql`${posts.publishedAt} desc nulls last`, desc(posts.id));
}

export async function getPublishedPostPreview(
  slug: string,
): Promise<{ title: string; excerpt: string } | null> {
  const [row] = await db
    .select({ title: posts.title, excerpt: posts.excerpt })
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")));
  return row ?? null;
}

export async function getPublishedPost(slug: string): Promise<PostDetail | null> {
  const [row] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")));
  if (!row) return null;
  const [[card], bodyHtml] = await Promise.all([toCards([row]), renderMarkdown(row.body)]);
  return card ? { ...card, bodyHtml } : null;
}

export async function listAllPosts(): Promise<PostSummary[]> {
  return db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      status: posts.status,
      publishedAt: posts.publishedAt,
      updatedAt: posts.updatedAt,
    })
    .from(posts)
    .orderBy(desc(posts.updatedAt), desc(posts.id));
}

export async function getPostForEdit(id: string): Promise<PostEdit | null> {
  const post = await findPost(id);
  if (!post) return null;
  const covers = await findMediaById(post.coverMediaId ? [post.coverMediaId] : []);
  return { post, cover: post.coverMediaId ? (covers[post.coverMediaId] ?? null) : null };
}
