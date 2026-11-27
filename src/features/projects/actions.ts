"use server";

import { FOREIGN_KEY_VIOLATION, UNIQUE_VIOLATION, pgErrorCode } from "@/db/errors";
import { fail, failFromZod, ok, type ActionResult, type FieldErrors } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { GENERIC_ERROR } from "@/lib/messages";
import { revalidateSite } from "@/lib/revalidate";
import * as repo from "./repository";
import {
  projectCreateSchema,
  projectIdListSchema,
  projectIdSchema,
  projectUpdateSchema,
  publishStatusSchema,
  type ParsedProjectInput,
  type Project,
} from "./schema";
import { findProjectFieldErrors } from "./validation";

const FIELD_ERROR_SUMMARY = "Check the highlighted fields";
const DUPLICATE_SLUG: FieldErrors = { slug: ["Slug already in use"] };
const REORDER_MISMATCH = "The list changed. Reload the page and try again.";
const MISSING_FILE_OR_SKILL =
  "A selected skill or file no longer exists. Reload the page and try again.";

function failFromError(error: unknown): ActionResult<never> {
  const code = pgErrorCode(error);
  if (code === UNIQUE_VIOLATION) return fail(FIELD_ERROR_SUMMARY, DUPLICATE_SLUG);
  if (code === FOREIGN_KEY_VIOLATION) return fail(MISSING_FILE_OR_SKILL);
  return fail(GENERIC_ERROR);
}

async function saveWith(
  input: ParsedProjectInput,
  save: (input: ParsedProjectInput) => Promise<Project | null>,
  notFound: string,
): Promise<ActionResult<Project>> {
  try {
    const errors = await findProjectFieldErrors(input);
    if (Object.keys(errors).length > 0) return fail(FIELD_ERROR_SUMMARY, errors);
    const saved = await save(input);
    if (!saved) return fail(notFound);
    revalidateSite();
    return ok(saved);
  } catch (error) {
    return failFromError(error);
  }
}

export async function createProject(input: unknown): Promise<ActionResult<Project>> {
  await requireOwner();
  const parsed = projectCreateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  return saveWith(parsed.data, repo.createProject, "Project not found");
}

export async function updateProject(input: unknown): Promise<ActionResult<Project>> {
  await requireOwner();
  const parsed = projectUpdateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { id, ...values } = parsed.data;
  return saveWith(values, (data) => repo.updateProject(id, data), "Project not found");
}

export async function deleteProject(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = projectIdSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    await repo.deleteProject(parsed.data);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function reorderProjects(ids: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = projectIdListSchema.safeParse(ids);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    if (!(await repo.reorderProjects(parsed.data))) return fail(REORDER_MISMATCH);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function setProjectStatus(
  id: unknown,
  status: unknown,
): Promise<ActionResult<Project>> {
  await requireOwner();
  const parsedId = projectIdSchema.safeParse(id);
  if (!parsedId.success) return failFromZod(parsedId.error);
  const parsedStatus = publishStatusSchema.safeParse(status);
  if (!parsedStatus.success) return fail("Invalid status");
  try {
    const existing = await repo.findProject(parsedId.data);
    if (!existing) return fail("Project not found");
    if (parsedStatus.data === "published" && !existing.tagline) {
      return fail("Add a tagline before publishing", { tagline: ["Tagline is required"] });
    }
    const updated = await repo.setProjectStatus(parsedId.data, parsedStatus.data);
    if (!updated) return fail("Project not found");
    revalidateSite();
    return ok(updated);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
