import "server-only";
import { createHash } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { rateLimits } from "@/db/schema";
import { env } from "@/env";

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

export function rateLimitKey(scope: string, ip: string): string {
  const digest = createHash("sha256")
    .update(ip + env.AUTH_SECRET)
    .digest("hex");
  return `${scope}:${digest}`;
}

async function deleteEarlierWindows(key: string, windowStart: Date): Promise<void> {
  try {
    await db
      .delete(rateLimits)
      .where(and(eq(rateLimits.key, key), lt(rateLimits.windowStart, windowStart)));
  } catch (error) {
    console.error("Rate limit cleanup failed:", error);
  }
}

// Fixed window: every request in the same window upserts one row, so the count is exact under concurrency.
export async function hitRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);

  const [row] = await db
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  if (!row) throw new Error("Rate limit upsert returned no row");

  await deleteEarlierWindows(key, windowStart);

  return {
    allowed: row.count <= limit,
    remaining: Math.max(0, limit - row.count),
    retryAfterSeconds: Math.ceil((windowStart.getTime() + windowMs - now) / 1000),
  };
}
