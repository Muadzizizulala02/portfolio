import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { profile, socialLinks } from "@/db/schema";
import type { FieldErrors } from "@/lib/action-result";
import { findMediaRefError } from "@/features/media/refs";
import type { ParsedProfileInput, Profile, SocialLink, SocialLinkInput } from "./schema";

const PROFILE_ID = 1;

export async function getProfile(): Promise<Profile | null> {
  const [row] = await db.select().from(profile).where(eq(profile.id, PROFILE_ID));
  return row ?? null;
}

export async function upsertProfile(input: ParsedProfileInput): Promise<Profile> {
  const [row] = await db
    .insert(profile)
    .values({ ...input, id: PROFILE_ID })
    .onConflictDoUpdate({ target: profile.id, set: input })
    .returning();
  if (!row) throw new Error("Profile upsert returned no row");
  return row;
}

export async function listSocialLinks(): Promise<SocialLink[]> {
  return db.select().from(socialLinks).orderBy(asc(socialLinks.position));
}

export async function saveSocialLinks(links: readonly SocialLinkInput[]): Promise<SocialLink[]> {
  return db.transaction(async (tx) => {
    await tx.delete(socialLinks);
    if (links.length === 0) return [];
    const rows = await tx
      .insert(socialLinks)
      .values(links.map((link, position) => ({ ...link, position })))
      .returning();
    return rows.sort((a, b) => a.position - b.position);
  });
}

export async function findProfileMediaErrors(
  input: Pick<ParsedProfileInput, "avatarMediaId" | "resumeMediaId">,
): Promise<FieldErrors> {
  const [avatar, resume] = await Promise.all([
    findMediaRefError(input.avatarMediaId, "image", "avatar"),
    findMediaRefError(input.resumeMediaId, "file", "résumé"),
  ]);
  return {
    ...(avatar ? { avatarMediaId: [avatar] } : {}),
    ...(resume ? { resumeMediaId: [resume] } : {}),
  };
}
