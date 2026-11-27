import "server-only";
import type { z } from "zod";
import { env } from "@/env";

export const GITHUB_REVALIDATE_SECONDS = 21600;
const REQUEST_TIMEOUT_MS = 5000;

type GithubRequest = { method?: "POST"; body?: string };

function buildInit({ method, body }: GithubRequest): RequestInit & {
  next: { revalidate: number };
} {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "portfolio-site",
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  };
  return {
    ...(method ? { method } : {}),
    ...(body === undefined ? {} : { body }),
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    // An explicit positive revalidate opts the fetch (POST and Authorization included)
    // into the Next data cache; only 200 responses are stored.
    next: { revalidate: GITHUB_REVALIDATE_SECONDS },
  };
}

export async function githubFetch<Schema extends z.ZodType>(
  url: string,
  schema: Schema,
  request: GithubRequest = {},
): Promise<z.output<Schema> | null> {
  try {
    const response = await fetch(url, buildInit(request));
    if (!response.ok) {
      console.error("GitHub request failed", response.status);
      return null;
    }
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      console.error("GitHub response was not in the expected shape");
      return null;
    }
    return parsed.data;
  } catch {
    console.error("GitHub request failed");
    return null;
  }
}
