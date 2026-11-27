"use server";

import { FOREIGN_KEY_VIOLATION, UNIQUE_VIOLATION, pgErrorCode } from "@/db/errors";
import { findMediaRefError } from "@/features/media/refs";
import { fail, failFromZod, ok, type ActionResult, type FieldErrors } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import { publishBlocker } from "./publish-rules";
import * as repo from "./repository";
import {
  postIdSchema,
  postInputSchema,
  postStatusSchema,
  postUpdateSchema,
  type ParsedPostInput,
  type Post,
} from "./schema";

const FIELD_ERROR_SUMMARY = "Check the highlighted fields";
const DUPLICATE_SLUG: FieldErrors = { slug: ["Slug already in use"] };
const MISSING_FILE = "The selected cover no longer exists. Reload the page and try again.";
const NOT_FOUND = "Post not found";

function failFromError(error: unknown): ActionResult<never> {
  const code = pgErrorCode(error);
  if (code === UNIQUE_VIOLATION) return fail(FIELD_ERROR_SUMMARY, DUPLICATE_SLUG);
  if (code === FOREIGN_KEY_VIOLATION) return fail(MISSING_FILE);
  return fail(GENERIC_ERROR);
}

async function findCoverErrors(input: ParsedPostInput): Promise<FieldErrors> {
  const message = await findMediaRefError(input.coverMediaId, "image", "cover");
  return message ? { coverMediaId: [message] } : {};
}

type Precheck = () => Promise<ActionResult<never> | null>;

async function saveWith(
  input: ParsedPostInput,
  save: (input: ParsedPostInput) => Promise<Post | null>,
  precheck?: Precheck,
): Promise<ActionResult<Post>> {
  try {
    const blocked = await precheck?.();
    if (blocked) return blocked;
    const errors = await findCoverErrors(input);
    if (Object.keys(errors).length > 0) return fail(FIELD_ERROR_SUMMARY, errors);
    const saved = await save(input);
    if (!saved) return fail(NOT_FOUND);
    revalidateSite();
    return ok(saved);
  } catch (error) {
    return failFromError(error);
  }
}

export async function createPost(input: unknown): Promise<ActionResult<Post>> {
  await requireOwner();
  const parsed = postInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  return saveWith(parsed.data, repo.createPost);
}

export async function updatePost(input: unknown): Promise<ActionResult<Post>> {
  await requireOwner();
  const parsed = postUpdateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { id, ...values } = parsed.data;
  const requirePublishable: Precheck = async () => {
    const existing = await repo.findPost(id);
    if (!existing) return fail(NOT_FOUND);
    return existing.status === "published" ? publishBlocker(values, "published") : null;
  };
  return saveWith(values, (data) => repo.updatePost(id, data), requirePublishable);
}

export async function deletePost(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = postIdSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    await repo.deletePost(parsed.data);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function setPostStatus(id: unknown, status: unknown): Promise<ActionResult<Post>> {
  await requireOwner();
  const parsedId = postIdSchema.safeParse(id);
  if (!parsedId.success) return failFromZod(parsedId.error);
  const parsedStatus = postStatusSchema.safeParse(status);
  if (!parsedStatus.success) return fail("Invalid status");
  try {
    const existing = await repo.findPost(parsedId.data);
    if (!existing) return fail(NOT_FOUND);
    const blocked =
      parsedStatus.data === "published" ? publishBlocker(existing, "publishing") : null;
    if (blocked) return blocked;
    const updated = await repo.setPostStatus(parsedId.data, parsedStatus.data);
    if (!updated) return fail(NOT_FOUND);
    revalidateSite();
    return ok(updated);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
