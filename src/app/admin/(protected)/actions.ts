"use server";

import { signOut } from "@/lib/auth/config";

export async function signOutOwner(): Promise<void> {
  await signOut({ redirectTo: "/admin/sign-in" });
}
