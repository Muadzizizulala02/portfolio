import "server-only";
import { findMediaRefError } from "@/features/media/refs";
import type { FieldErrors } from "@/lib/action-result";
import { iconSvgPath } from "@/lib/icons";
import type { ParsedCertificateInput } from "./schema";

export async function findCertificateFieldErrors(
  input: ParsedCertificateInput,
): Promise<FieldErrors> {
  const [fileError, logoError] = await Promise.all([
    findMediaRefError(input.mediaId, "file", "certificate"),
    findMediaRefError(input.iconMediaId, "image", "logo"),
  ]);
  const errors: FieldErrors = {};
  if (fileError) errors.mediaId = [fileError];
  if (input.iconSlug && iconSvgPath(input.iconSlug) === null) {
    errors.iconSlug = ["Choose a logo from the logo search"];
  }
  if (logoError) errors.iconMediaId = [logoError];
  return errors;
}
