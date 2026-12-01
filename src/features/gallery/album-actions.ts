"use server";

import { pgErrorCode, UNIQUE_VIOLATION } from "@/db/errors";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import * as repo from "./album-repository";
import {
  albumIdSchema,
  albumNameSchema,
  albumOrderSchema,
  albumRenameSchema,
  type Album,
} from "./album-schema";

const ALBUM_NOT_FOUND = "Album not found";
const REORDER_MISMATCH = "The list changed. Reload the page and try again.";

function failFromError(error: unknown): ActionResult<never> {
  if (pgErrorCode(error) !== UNIQUE_VIOLATION) return fail(GENERIC_ERROR);
  return fail("Check the highlighted fields", {
    name: ["An album with this name already exists"],
  });
}

export async function createAlbum(input: unknown): Promise<ActionResult<Album>> {
  await requireOwner();
  const parsed = albumNameSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const created = await repo.createAlbum(parsed.data.name);
    revalidateSite();
    return ok(created);
  } catch (error) {
    return failFromError(error);
  }
}

export async function renameAlbum(input: unknown): Promise<ActionResult<Album>> {
  await requireOwner();
  const parsed = albumRenameSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const renamed = await repo.renameAlbum(parsed.data.id, parsed.data.name);
    if (!renamed) return fail(ALBUM_NOT_FOUND);
    revalidateSite();
    return ok(renamed);
  } catch (error) {
    return failFromError(error);
  }
}

export async function deleteAlbum(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = albumIdSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    if (!(await repo.findAlbum(parsed.data))) return fail(ALBUM_NOT_FOUND);
    await repo.deleteAlbum(parsed.data);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function reorderAlbums(ids: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = albumOrderSchema.safeParse(ids);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    if (!(await repo.reorderAlbums(parsed.data))) return fail(REORDER_MISMATCH);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
