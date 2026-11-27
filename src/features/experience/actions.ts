"use server";

import { revalidatePath } from "next/cache";
import { pgErrorCode } from "@/db/errors";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { findMediaRefError } from "@/features/media/refs";
import * as repo from "./repository";
import {
  experienceIdSchema,
  experienceInputSchema,
  experienceUpdateSchema,
  type Experience,
} from "./schema";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const FOREIGN_KEY_VIOLATION = "23503";

function revalidateSite(): void {
  revalidatePath("/", "layout");
}

function failFromError(error: unknown): ActionResult<never> {
  if (pgErrorCode(error) === FOREIGN_KEY_VIOLATION) {
    return fail("The selected logo no longer exists. Upload it again.");
  }
  return fail(GENERIC_ERROR);
}

export async function createExperience(input: unknown): Promise<ActionResult<Experience>> {
  await requireOwner();
  const parsed = experienceInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const logoError = await findMediaRefError(parsed.data.logoMediaId, "image", "logo");
    if (logoError) return fail("Check the highlighted fields", { logoMediaId: [logoError] });
    const created = await repo.createExperience(parsed.data);
    revalidateSite();
    return ok(created);
  } catch (error) {
    return failFromError(error);
  }
}

export async function updateExperience(input: unknown): Promise<ActionResult<Experience>> {
  await requireOwner();
  const parsed = experienceUpdateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { id, ...values } = parsed.data;
  try {
    const logoError = await findMediaRefError(values.logoMediaId, "image", "logo");
    if (logoError) return fail("Check the highlighted fields", { logoMediaId: [logoError] });
    const updated = await repo.updateExperience(id, values);
    if (!updated) return fail("Experience not found");
    revalidateSite();
    return ok(updated);
  } catch (error) {
    return failFromError(error);
  }
}

export async function deleteExperience(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = experienceIdSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    await repo.deleteExperience(parsed.data);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
