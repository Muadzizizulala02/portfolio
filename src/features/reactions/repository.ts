import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { posts, reactions } from "@/db/schema";
import { EMOJI_KEYS, type Emoji } from "./emoji";
import type { ReactionSummary } from "./schema";

export async function findPublishedPostId(slug: string): Promise<string | null> {
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")))
    .limit(1);
  return row?.id ?? null;
}

export async function getReactionSummary(
  postId: string,
  visitorId?: string,
): Promise<ReactionSummary> {
  const mine = visitorId
    ? sql<boolean>`bool_or(${reactions.visitorId} = ${visitorId}::uuid)`
    : sql<boolean>`false`;
  const rows = await db
    .select({ emoji: reactions.emoji, count: sql<number>`count(*)::int`, mine })
    .from(reactions)
    .where(eq(reactions.postId, postId))
    .groupBy(reactions.emoji);

  const counts = Object.fromEntries(
    EMOJI_KEYS.map((emoji) => [emoji, rows.find((row) => row.emoji === emoji)?.count ?? 0]),
  ) as Record<Emoji, number>;
  return {
    counts,
    mine: EMOJI_KEYS.filter((emoji) => rows.some((row) => row.emoji === emoji && row.mine)),
  };
}

export async function setReaction(
  postId: string,
  visitorId: string,
  emoji: Emoji,
  active: boolean,
): Promise<ReactionSummary> {
  if (active) {
    await db.insert(reactions).values({ postId, visitorId, emoji }).onConflictDoNothing();
  } else {
    await db
      .delete(reactions)
      .where(
        and(
          eq(reactions.postId, postId),
          eq(reactions.visitorId, visitorId),
          eq(reactions.emoji, emoji),
        ),
      );
  }
  return getReactionSummary(postId, visitorId);
}
