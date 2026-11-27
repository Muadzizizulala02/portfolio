"use server";

import { signIn } from "@/lib/auth/config";

export async function signInWithGithub(): Promise<void> {
  await signIn("github", { redirectTo: "/admin" });
}
