import { z } from "zod";
import type { posts } from "@/db/schema/posts";
import type { Media } from "@/features/media/schema";
import { withResolvedSlug } from "@/lib/slug-field";

export type Post = typeof posts.$inferSelect;
export type PublishStatus = Post["status"];

export type PostCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover: Media | null;
  publishedAt: Date;
  readTimeMinutes: number;
};

export type PostDetail = PostCard & { bodyHtml: string };

export type PostSummary = Pick<
  Post,
  "id" | "slug" | "title" | "status" | "publishedAt" | "updatedAt"
>;

export type PostEdit = { post: Post; cover: Media | null };

export const MAX_TITLE_LENGTH = 120;
export const MAX_EXCERPT_LENGTH = 300;
// Matches the cap on the editor's live preview.
export const MAX_BODY_LENGTH = 100_000;

const PUBLISH_DATE_MESSAGE = "Enter a valid publish date (YYYY-MM-DD)";
const NOON_UTC = "T12:00:00.000Z";

const nullIfEmpty = (value: string | null | undefined) => value || null;

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} is limited to ${max} characters`).default("");

const coverMediaIdField = z
  .string()
  .trim()
  .nullish()
  .transform(nullIfEmpty)
  .pipe(z.uuid("Invalid media id").nullable());

const publishedAtField = z
  .union([z.iso.date(PUBLISH_DATE_MESSAGE), z.literal("")])
  .nullish()
  .transform((value) => (value ? new Date(`${value}${NOON_UTC}`) : null));

const postShape = {
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(MAX_TITLE_LENGTH, `Title is limited to ${MAX_TITLE_LENGTH} characters`),
  slug: z.string().trim().max(MAX_TITLE_LENGTH).nullish().transform(nullIfEmpty),
  excerpt: optionalText(MAX_EXCERPT_LENGTH, "Excerpt"),
  // Not trimmed: leading indentation is meaningful in Markdown (indented code blocks).
  body: z
    .string()
    .max(MAX_BODY_LENGTH, `Body is limited to ${MAX_BODY_LENGTH} characters`)
    .default(""),
  coverMediaId: coverMediaIdField,
  publishedAt: publishedAtField,
};

export const postInputSchema = withResolvedSlug(z.object(postShape));
export const postUpdateSchema = withResolvedSlug(
  z.object({ ...postShape, id: z.uuid("Invalid post id") }),
);

export type PostInput = z.input<typeof postInputSchema>;
export type PostUpdateInput = z.input<typeof postUpdateSchema>;
export type ParsedPostInput = z.output<typeof postInputSchema>;

export const postIdSchema = z.uuid("Invalid id");
export const postStatusSchema = z.enum(["draft", "published"]);

const PUBLISH_FIELDS = ["title", "excerpt", "body"] as const;

type PublishField = (typeof PUBLISH_FIELDS)[number];

export function missingPublishFields(post: Pick<Post, PublishField>): PublishField[] {
  return PUBLISH_FIELDS.filter((field) => post[field].trim() === "");
}
