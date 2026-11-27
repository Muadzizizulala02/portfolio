"use server";

import { z } from "zod";
import { failFromZod, ok, type ActionResult } from "@/lib/action-result";
import { requireOwner } from "@/lib/auth/owner";
import { searchIcons, type IconSummary } from "@/lib/icons";

const MAX_SEARCH_QUERY = 50;
const ICON_RESULT_LIMIT = 20;

const searchQuerySchema = z
  .string()
  .trim()
  .max(MAX_SEARCH_QUERY, `Search is limited to ${MAX_SEARCH_QUERY} characters`);

export async function searchIconsAction(query: string): Promise<ActionResult<IconSummary[]>> {
  await requireOwner();
  const parsed = searchQuerySchema.safeParse(query);
  if (!parsed.success) return failFromZod(parsed.error);
  return ok(searchIcons(parsed.data, ICON_RESULT_LIMIT));
}
