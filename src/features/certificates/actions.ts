"use server";

import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import * as repo from "./repository";
import {
  certificateIdSchema,
  certificateInputSchema,
  certificateUpdateSchema,
  type ParsedCertificateInput,
} from "./schema";
import { findCertificateFieldErrors } from "./validation";

async function saveChecked(
  input: ParsedCertificateInput,
  save: () => Promise<{ id: string } | null>,
): Promise<ActionResult<{ id: string }>> {
  try {
    const errors = await findCertificateFieldErrors(input);
    if (Object.keys(errors).length > 0) return fail("Check the highlighted fields", errors);
    const saved = await save();
    if (!saved) return fail("Certificate not found");
    revalidateSite();
    return ok({ id: saved.id });
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function createCertificate(input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireOwner();
  const parsed = certificateInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  return saveChecked(parsed.data, () => repo.createCertificate(parsed.data));
}

export async function updateCertificate(input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireOwner();
  const parsed = certificateUpdateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { id, ...values } = parsed.data;
  return saveChecked(values, () => repo.updateCertificate(id, values));
}

export async function deleteCertificate(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = certificateIdSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    await repo.deleteCertificate(parsed.data);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
