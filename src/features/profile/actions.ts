"use server";

import { revalidatePath } from "next/cache";
import { pgErrorCode } from "@/db/errors";
import { fail, failFromZod, ok, type ActionResult, type FieldErrors } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { iconSvgPath, searchIcons, type IconSummary } from "@/lib/icons";
import { findProfileMediaErrors, saveSocialLinks, upsertProfile } from "./repository";
import {
  profileInputSchema,
  searchQuerySchema,
  socialLinksPayloadSchema,
  type Profile,
  type SocialLink,
  type SocialLinkInput,
} from "./schema";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const FOREIGN_KEY_VIOLATION = "23503";
const ICON_RESULT_LIMIT = 20;

function revalidateSite(): void {
  revalidatePath("/", "layout");
}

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

export async function searchIconsAction(query: string): Promise<ActionResult<IconSummary[]>> {
  await requireOwner();
  const parsed = searchQuerySchema.safeParse(query);
  if (!parsed.success) return failFromZod(parsed.error);
  return ok(searchIcons(parsed.data, ICON_RESULT_LIMIT));
}
