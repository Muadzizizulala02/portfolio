import { posts, reactions } from "@/db/schema";
import { createPost, listAllPosts, setPostStatus } from "@/features/posts/repository";
import type { ParsedPostInput } from "@/features/posts/schema";
import type { Db } from "./shared-fixtures";

export const input = (overrides: Partial<ParsedPostInput> = {}): ParsedPostInput => ({
  slug: "hello",
  title: "Hello",
  excerpt: "A first post",
  body: "Some body text",
  coverMediaId: null,
  publishedAt: null,
  ...overrides,
});

export async function publish(slug: string, extra: Partial<ParsedPostInput> = {}) {
  const created = await createPost(input({ slug, title: slug, ...extra }));
  const published = await setPostStatus(created.id, "published");
  return published!;
}

export async function listedSlugs(): Promise<string[]> {
  return (await listAllPosts()).map((post) => post.slug);
}

export const VISITOR = "0b8c9a42-7e0d-4f6e-8d57-1b7a2d9c4e22";

export async function react(db: Db, postId: string, emoji: "heart" | "fire" = "heart") {
  await db.insert(reactions).values({ postId, visitorId: VISITOR, emoji });
}

export const snapshot = async (db: Db) => ({
  posts: await db.select().from(posts),
  reactions: await db.select().from(reactions),
});
