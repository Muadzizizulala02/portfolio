import { formText } from "@/lib/form-text";
import type { PostInput } from "./schema";

export function formDataToPostInput(data: FormData): PostInput {
  return {
    title: formText(data, "title"),
    slug: formText(data, "slug"),
    excerpt: formText(data, "excerpt"),
    body: formText(data, "body"),
    coverMediaId: formText(data, "coverMediaId") || null,
    publishedAt: formText(data, "publishedAt"),
  };
}
