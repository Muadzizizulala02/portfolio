"use server";

import { findMediaRefError } from "@/features/media/refs";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import * as repo from "./repository";
import { certificateIdSchema, certificateInputSchema } from "./schema";

export async function createCertificate(input: unknown): Promise<ActionResult<{ id: string }>> {
  await requireOwner();
  const parsed = certificateInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const fileError = await findMediaRefError(parsed.data.mediaId, "file", "certificate");
    if (fileError) return fail("Check the highlighted fields", { mediaId: [fileError] });
    const created = await repo.createCertificate(parsed.data);
    revalidateSite();
    return ok({ id: created.id });
  } catch {
    return fail(GENERIC_ERROR);
  }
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
