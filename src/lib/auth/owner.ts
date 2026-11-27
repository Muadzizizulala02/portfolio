import { redirect } from "next/navigation";
import { env } from "@/env";
import { auth } from "@/lib/auth/config";
import { isOwner } from "@/lib/auth/policy";

export { isOwner };

export type OwnerSession = { githubId: string; name: string; image?: string };

const SIGN_IN_PATH = "/admin/sign-in";
const DEFAULT_OWNER_NAME = "Owner";

export async function requireOwner(): Promise<OwnerSession> {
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
