import "server-only";
import { getProfile } from "./repository";

export const FALLBACK_OWNER_NAME = "Portfolio";

// The shell renders on every public page, including error pages, so it must never throw.
export async function loadOwnerName(): Promise<string> {
  try {
    return (await getProfile())?.name ?? FALLBACK_OWNER_NAME;
  } catch {
    return FALLBACK_OWNER_NAME;
  }
}
