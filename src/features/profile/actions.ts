"use server";

import { FOREIGN_KEY_VIOLATION, pgErrorCode } from "@/db/errors";
import { fail, failFromZod, ok, type ActionResult, type FieldErrors } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import { iconSvgPath } from "@/lib/icons";
import { findProfileMediaErrors, saveSocialLinks, upsertProfile } from "./repository";
import {
  profileInputSchema,
  socialLinksPayloadSchema,
  type Profile,
  type SocialLink,
  type SocialLinkInput,
} from "./schema";

function unknownPlatformErrors(links: readonly SocialLinkInput[]): FieldErrors {
  const errors: FieldErrors = {};
  links.forEach(({ platform }, index) => {
    if (iconSvgPath(platform) === null) {
      errors[`links.${index}.platform`] = ["Choose a platform from the icon search"];
    }
  });
  return errors;
}

export async function updateProfile(input: unknown): Promise<ActionResult<Profile>> {
  await requireOwner();
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  try {
    const mediaErrors = await findProfileMediaErrors(parsed.data);
    if (Object.keys(mediaErrors).length > 0) {
      return fail("Check the highlighted fields", mediaErrors);
    }
    const saved = await upsertProfile(parsed.data);
    revalidateSite();
    return ok(saved);
  } catch (error) {
    if (pgErrorCode(error) === FOREIGN_KEY_VIOLATION) {
      return fail("A selected file no longer exists. Upload it again.");
    }
    return fail(GENERIC_ERROR);
  }
}

export async function updateSocialLinks(links: unknown): Promise<ActionResult<SocialLink[]>> {
  await requireOwner();
  const parsed = socialLinksPayloadSchema.safeParse({ links });
  if (!parsed.success) return failFromZod(parsed.error);
  const platformErrors = unknownPlatformErrors(parsed.data.links);
  if (Object.keys(platformErrors).length > 0) {
    return fail("Check the highlighted fields", platformErrors);
  }

  try {
    const saved = await saveSocialLinks(parsed.data.links);
    revalidateSite();
    return ok(saved);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
