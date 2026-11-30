import "server-only";
import { env } from "@/env";

// Reading one env key validates the whole env, so a partial deploy config would throw here;
// pages treat that the same as "no username" and skip the graph.
export function githubUsername(): string | null {
  try {
    return env.GITHUB_USERNAME;
  } catch {
    return null;
  }
}
