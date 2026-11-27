import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { env } from "@/env";
import { auth } from "@/lib/auth/config";
import { isOwner } from "@/lib/auth/policy";

export { isOwner };

export type OwnerSession = { githubId: string; name: string; image?: string };

const SIGN_IN_PATH = "/admin/sign-in";
const DEFAULT_OWNER_NAME = "Owner";

async function resolveOwner(): Promise<OwnerSession> {
  const session = await auth();
  const user = session?.user;
  if (!user || !isOwner(user.githubId, env.OWNER_GITHUB_ID)) {
    redirect(SIGN_IN_PATH);
  }
  return {
    githubId: user.githubId,
    name: user.name ?? DEFAULT_OWNER_NAME,
    ...(user.image ? { image: user.image } : {}),
  };
}

// Memoized per request so the layout and the page decode the session once.
export const requireOwner: () => Promise<OwnerSession> = cache(resolveOwner);
