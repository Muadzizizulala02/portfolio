"use server";

import { revalidatePath } from "next/cache";
import { pgErrorCode } from "@/db/errors";
import { fail, failFromZod, ok, type ActionResult, type FieldErrors } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import * as repo from "./repository";
import {
  categoryInputSchema,
  categoryRenameSchema,
  idListSchema,
  idSchema,
  skillInputSchema,
  skillUpdateSchema,
  type Skill,
  type SkillCategory,
} from "./schema";
import { findSkillFieldErrors } from "./validation";

const GENERIC_ERROR = "Something went wrong. Please try again.";
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
const RESTRICT_VIOLATION = "23001";
const DUPLICATE_NAME: FieldErrors = { name: ["A category with this name already exists"] };
const REORDER_MISMATCH = "The list changed. Reload the page and try again.";

function revalidateSite(): void {
  revalidatePath("/", "layout");
}

function skillsInCategoryMessage(count: number, name: string): string {
  return `Move or delete the ${count} skill${count === 1 ? "" : "s"} in ${name} first`;
}

function failFromError(error: unknown): ActionResult<never> {
  const code = pgErrorCode(error);
  if (code === UNIQUE_VIOLATION) return fail("Check the highlighted fields", DUPLICATE_NAME);
  if (code === FOREIGN_KEY_VIOLATION) {
    return fail("A selected category or file no longer exists. Reload the page and try again.");
  }
  return fail(GENERIC_ERROR);
}

export async function createCategory(input: unknown): Promise<ActionResult<SkillCategory>> {
  await requireOwner();
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const created = await repo.createCategory(parsed.data.name);
    revalidateSite();
    return ok(created);
  } catch (error) {
    return failFromError(error);
  }
}

export async function renameCategory(input: unknown): Promise<ActionResult<SkillCategory>> {
  await requireOwner();
  const parsed = categoryRenameSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const renamed = await repo.renameCategory(parsed.data.id, parsed.data.name);
    if (!renamed) return fail("Category not found");
    revalidateSite();
    return ok(renamed);
  } catch (error) {
    return failFromError(error);
  }
}

async function removeCategory(id: string): Promise<ActionResult<void>> {
  const category = await repo.findCategory(id);
  if (!category) return fail("Category not found");
  const count = await repo.countSkillsInCategory(id);
  if (count > 0) return fail(skillsInCategoryMessage(count, category.name));
  try {
    await repo.deleteCategory(id);
  } catch (error) {
    // A skill can be added between the count and the delete
    if (pgErrorCode(error) !== RESTRICT_VIOLATION) throw error;
    return fail(`Move or delete the skills in ${category.name} first`);
  }
  revalidateSite();
  return ok(undefined);
}

export async function deleteCategory(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    return await removeCategory(parsed.data);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function reorderCategories(ids: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = idListSchema.safeParse(ids);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    if (!(await repo.reorderCategories(parsed.data))) return fail(REORDER_MISMATCH);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function createSkill(input: unknown): Promise<ActionResult<Skill>> {
  await requireOwner();
  const parsed = skillInputSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    const errors = await findSkillFieldErrors(parsed.data);
    if (Object.keys(errors).length > 0) return fail("Check the highlighted fields", errors);
    const created = await repo.createSkill(parsed.data);
    revalidateSite();
    return ok(created);
  } catch (error) {
    return failFromError(error);
  }
}

export async function updateSkill(input: unknown): Promise<ActionResult<Skill>> {
  await requireOwner();
  const parsed = skillUpdateSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { id, ...values } = parsed.data;
  try {
    const errors = await findSkillFieldErrors(values);
    if (Object.keys(errors).length > 0) return fail("Check the highlighted fields", errors);
    const updated = await repo.updateSkill(id, values);
    if (!updated) return fail("Skill not found");
    revalidateSite();
    return ok(updated);
  } catch (error) {
    return failFromError(error);
  }
}

export async function deleteSkill(id: unknown): Promise<ActionResult<void>> {
  await requireOwner();
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return failFromZod(parsed.error);
  try {
    await repo.deleteSkill(parsed.data);
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}

export async function reorderSkills(
  categoryId: unknown,
  ids: unknown,
): Promise<ActionResult<void>> {
  await requireOwner();
  const parsedCategory = idSchema.safeParse(categoryId);
  if (!parsedCategory.success) return failFromZod(parsedCategory.error);
  const parsedIds = idListSchema.safeParse(ids);
  if (!parsedIds.success) return failFromZod(parsedIds.error);
  try {
    if (!(await repo.reorderSkills(parsedCategory.data, parsedIds.data))) {
      return fail(REORDER_MISMATCH);
    }
    revalidateSite();
    return ok(undefined);
  } catch {
    return fail(GENERIC_ERROR);
  }
}
