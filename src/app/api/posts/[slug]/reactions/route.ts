import type { NextRequest } from "next/server";
import { env } from "@/env";
import {
  findPublishedPostId,
  getReactionSummary,
  setReaction,
} from "@/features/reactions/repository";
import { reactionBodySchema, type ReactionBody } from "@/features/reactions/schema";
import { issueVisitorCookie, readVisitorId } from "@/features/reactions/visitor";
import { apiData, apiError } from "@/lib/api-response";
import { clientIp } from "@/lib/client-ip";
import { hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

const RATE_LIMIT = 30;
const RATE_WINDOW_SECONDS = 60;
const MAX_BODY_CHARS = 1024;

function serverError(error: unknown): Response {
  console.error("Reaction request failed:", error);
  return apiError("Something went wrong", 500);
}

// A browser always sends Origin on a cross-site or fetch POST, so a missing one is not a browser.
function isOwnOrigin(request: NextRequest): boolean {
  return request.headers.get("origin") === new URL(env.SITE_URL).origin;
}

async function readBody(request: NextRequest): Promise<ReactionBody | null> {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) return null;
  try {
    const parsed = reactionBodySchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

async function handlePost(request: NextRequest, params: Context["params"]): Promise<Response> {
  if (!isOwnOrigin(request)) return apiError("Forbidden", 403);

  const key = rateLimitKey("react", clientIp(request.headers));
  const limit = await hitRateLimit(key, RATE_LIMIT, RATE_WINDOW_SECONDS);
  if (!limit.allowed) {
    return apiError("Too many requests", 429, { "Retry-After": String(limit.retryAfterSeconds) });
  }

  const body = await readBody(request);
  if (!body) return apiError("Invalid reaction", 400);

  const visitorId = readVisitorId(request);
  if (!visitorId) return apiError("Visitor cookie missing or invalid", 400);

  const postId = await findPublishedPostId((await params).slug);
  if (!postId) return apiError("Post not found", 404);

  return apiData(await setReaction(postId, visitorId, body.emoji, body.active));
}

export async function POST(request: NextRequest, { params }: Context): Promise<Response> {
  try {
    return await handlePost(request, params);
  } catch (error) {
    return serverError(error);
  }
}

async function handleGet(request: NextRequest, params: Context["params"]): Promise<Response> {
  const postId = await findPublishedPostId((await params).slug);
  if (!postId) return apiError("Post not found", 404);

  const visitorId = readVisitorId(request);
  const response = apiData(await getReactionSummary(postId, visitorId ?? undefined));
  if (!visitorId) issueVisitorCookie(response);
  return response;
}

export async function GET(request: NextRequest, { params }: Context): Promise<Response> {
  try {
    return await handleGet(request, params);
  } catch (error) {
    return serverError(error);
  }
}
