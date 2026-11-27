import { fail, type ActionResult, type FieldErrors } from "@/lib/action-result";
import { missingPublishFields, type Post } from "./schema";

type PublishContext = "publishing" | "published";

const NOUN_PHRASES = { title: "a title", excerpt: "an excerpt", body: "a body" };
const FIELD_NAMES = { title: "Title", excerpt: "Excerpt", body: "Body" };

const FIELD_SUFFIX: Record<PublishContext, string> = {
  publishing: "is required to publish",
  published: "is required while the post is published",
};

function joinPhrases(phrases: readonly string[]): string {
  const last = phrases.at(-1);
  return phrases.length < 2 ? (last ?? "") : `${phrases.slice(0, -1).join(", ")} and ${last}`;
}

function summary(phrases: string, context: PublishContext): string {
  return context === "publishing"
    ? `Add ${phrases} before publishing`
    : `A published post needs ${phrases}`;
}

export function publishBlocker(
  post: Pick<Post, "title" | "excerpt" | "body">,
  context: PublishContext,
): ActionResult<never> | null {
  const missing = missingPublishFields(post);
  if (missing.length === 0) return null;
  const fieldErrors: FieldErrors = Object.fromEntries(
    missing.map((field) => [field, [`${FIELD_NAMES[field]} ${FIELD_SUFFIX[context]}`]]),
  );
  const phrases = joinPhrases(missing.map((field) => NOUN_PHRASES[field]));
  return fail(summary(phrases, context), fieldErrors);
}
