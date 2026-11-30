import "server-only";
import type { FieldErrors } from "@/lib/action-result";
import { findMediaRefError } from "@/features/media/refs";
import { findMissingSkillIds } from "./repository";
import type { ParsedProjectInput } from "./schema";

async function findScreenshotErrors(
  screenshots: ParsedProjectInput["screenshots"],
): Promise<FieldErrors> {
  const messages = await Promise.all(
    screenshots.map((shot) => findMediaRefError(shot.mediaId, "image", "screenshot")),
  );
  const errors: FieldErrors = {};
  messages.forEach((message, index) => {
    if (message) errors[`screenshots.${index}.mediaId`] = [message];
  });
  return errors;
}

export async function findProjectFieldErrors(input: ParsedProjectInput): Promise<FieldErrors> {
  const [thumbnailError, demoVideoError, screenshotErrors, missingSkills] = await Promise.all([
    findMediaRefError(input.thumbnailMediaId, "image", "thumbnail"),
    findMediaRefError(input.demoVideoMediaId, "video", "demo video"),
    findScreenshotErrors(input.screenshots),
    findMissingSkillIds(input.skillIds),
  ]);
  const errors: FieldErrors = { ...screenshotErrors };
  if (thumbnailError) errors.thumbnailMediaId = [thumbnailError];
  if (demoVideoError) errors.demoVideoMediaId = [demoVideoError];
  if (missingSkills.length > 0) {
    errors.skillIds = ["A selected skill no longer exists. Reload the page and try again."];
  }
  return errors;
}
