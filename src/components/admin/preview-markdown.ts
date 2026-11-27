"use server";

import { z } from "zod";
import { requireOwner } from "@/lib/auth/owner";
import { renderMarkdown } from "@/lib/markdown";

const MAX_MARKDOWN_LENGTH = 100_000;
const markdownSchema = z.string().max(MAX_MARKDOWN_LENGTH, "Markdown is too long to preview");

export async function previewMarkdown(markdown: string): Promise<string> {
  await requireOwner();
  return renderMarkdown(markdownSchema.parse(markdown));
}
