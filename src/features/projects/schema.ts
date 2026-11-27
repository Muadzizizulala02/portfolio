import { z } from "zod";
import type { projects } from "@/db/schema/projects";
import type { Media } from "@/features/media/schema";
import type { Skill } from "@/features/skills/schema";
import { optionalHttpsUrlSchema } from "@/lib/https-url";
import { isValidSlug, slugify } from "@/lib/slug";
import { parseGithubRepo } from "./github-repo";
import { toEmbedUrl } from "./video-embed";

export type Project = typeof projects.$inferSelect;
export type PublishStatus = Project["status"];

export type ProjectSkill = Pick<Skill, "id" | "name" | "iconSlug">;

export type ProjectCard = {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  thumbnail: Media | null;
  featured: boolean;
  status: PublishStatus;
  skills: ProjectSkill[];
};

export type ProjectDetail = ProjectCard & {
  githubRepo: string | null;
  liveUrl: string | null;
  demoEmbedUrl: string | null;
  bodyHtml: string | null;
  screenshots: { media: Media; caption: string }[];
};

export type ProjectEdit = {
  project: Project;
  thumbnail: Media | null;
  skillIds: string[];
  screenshots: { id: string; media: Media; caption: string }[];
};

export const MAX_TITLE_LENGTH = 100;
export const MAX_TAGLINE_LENGTH = 160;
export const MAX_BODY_LENGTH = 20_000;
export const MAX_SKILLS = 20;
export const MAX_SCREENSHOTS = 12;
export const MAX_CAPTION_LENGTH = 200;

export const SLUG_FORMAT_MESSAGE = "Enter a slug using a–z, 0–9 and hyphens";
const GITHUB_MESSAGE = "Use owner/name or a github.com link";
const VIDEO_MESSAGE = "Use a YouTube, Vimeo or Loom link";

const nullIfEmpty = (value: string | null | undefined) => value || null;

const requiredText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is limited to ${max} characters`);

const optionalMediaId = z
  .string()
  .trim()
  .nullish()
  .transform(nullIfEmpty)
  .pipe(z.uuid("Invalid media id").nullable());

const githubRepoField = z
  .string()
  .trim()
  .nullish()
  .transform(nullIfEmpty)
  .transform((value, ctx) => {
    if (value === null) return null;
    const repo = parseGithubRepo(value);
    if (repo === null) ctx.issues.push({ code: "custom", message: GITHUB_MESSAGE, input: value });
    return repo;
  });

const demoVideoField = z
  .string()
  .trim()
  .nullish()
  .transform(nullIfEmpty)
  .transform((value, ctx) => {
    if (value !== null && toEmbedUrl(value) === null) {
      ctx.issues.push({ code: "custom", message: VIDEO_MESSAGE, input: value });
    }
    return value;
  });

const skillIdsField = z
  .array(z.uuid("Invalid skill id"))
  .default([])
  .transform((ids) => [...new Set(ids)])
  .pipe(z.array(z.string()).max(MAX_SKILLS, `Choose at most ${MAX_SKILLS} skills`));

const screenshotsField = z
  .array(
    z.object({
      mediaId: z.uuid("Invalid media id"),
      caption: z
        .string()
        .trim()
        .max(MAX_CAPTION_LENGTH, `Caption is limited to ${MAX_CAPTION_LENGTH} characters`)
        .default(""),
    }),
  )
  .max(MAX_SCREENSHOTS, `Add at most ${MAX_SCREENSHOTS} screenshots`)
  .default([]);

const sharedShape = {
  title: requiredText(MAX_TITLE_LENGTH, "Title"),
  slug: z.string().trim().max(MAX_TITLE_LENGTH).nullish().transform(nullIfEmpty),
  body: z
    .string()
    .trim()
    .max(MAX_BODY_LENGTH, `Body is limited to ${MAX_BODY_LENGTH} characters`)
    .nullish()
    .transform(nullIfEmpty),
  githubRepo: githubRepoField,
  liveUrl: optionalHttpsUrlSchema,
  demoVideoUrl: demoVideoField,
  thumbnailMediaId: optionalMediaId,
  featured: z.boolean().default(false),
  skillIds: skillIdsField,
  screenshots: screenshotsField,
};

function withResolvedSlug<S extends z.ZodType<{ title: string; slug: string | null }>>(schema: S) {
  return schema
    .superRefine((value, ctx) => {
      if (!isValidSlug(value.slug ?? slugify(value.title))) {
        ctx.addIssue({ code: "custom", message: SLUG_FORMAT_MESSAGE, path: ["slug"] });
      }
    })
    .transform((value) => ({ ...value, slug: value.slug ?? slugify(value.title) }));
}

const publishableShape = { ...sharedShape, tagline: requiredText(MAX_TAGLINE_LENGTH, "Tagline") };
// A draft can start with only a title, so the tagline may be empty until it is published.
const draftShape = {
  ...sharedShape,
  tagline: z
    .string()
    .trim()
    .max(MAX_TAGLINE_LENGTH, `Tagline is limited to ${MAX_TAGLINE_LENGTH} characters`)
    .default(""),
};

export const projectInputSchema = withResolvedSlug(z.object(publishableShape));
export const projectCreateSchema = withResolvedSlug(z.object(draftShape));
export const projectUpdateSchema = withResolvedSlug(
  z.object({ ...publishableShape, id: z.uuid("Invalid project id") }),
);

export type ProjectInput = z.input<typeof projectInputSchema>;
export type ProjectUpdateInput = z.input<typeof projectUpdateSchema>;
export type ParsedProjectInput = z.output<typeof projectInputSchema>;

export const projectIdSchema = z.uuid("Invalid id");
export const projectIdListSchema = z.array(z.uuid("Invalid id"));
export const publishStatusSchema = z.enum(["draft", "published"]);
