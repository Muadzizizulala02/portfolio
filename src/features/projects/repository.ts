import "server-only";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { reorderRows } from "@/db/reorder";
import { projectScreenshots, projectSkills, projects, skillCategories, skills } from "@/db/schema";
import { findMediaById } from "@/features/media/repository";
import type { Media } from "@/features/media/schema";
import { renderMarkdown } from "@/lib/markdown";
import type {
  ParsedProjectInput,
  Project,
  ProjectCard,
  ProjectDetail,
  ProjectEdit,
  ProjectSkill,
  PublishStatus,
} from "./schema";
import { toEmbedUrl } from "./video-embed";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const nextPosition = sql<number>`(select coalesce(max(${projects.position}), -1) + 1 from ${projects})`;

const projectOrder = [asc(projects.position), asc(projects.title)];

function projectColumns(input: ParsedProjectInput) {
  return {
    slug: input.slug,
    title: input.title,
    tagline: input.tagline,
    body: input.body,
    githubRepo: input.githubRepo,
    liveUrl: input.liveUrl,
    demoVideoUrl: input.demoVideoUrl,
    demoVideoMediaId: input.demoVideoMediaId,
    thumbnailMediaId: input.thumbnailMediaId,
    featured: input.featured,
  };
}

async function replaceRelated(tx: Tx, projectId: string, input: ParsedProjectInput): Promise<void> {
  await tx.delete(projectSkills).where(eq(projectSkills.projectId, projectId));
  await tx.delete(projectScreenshots).where(eq(projectScreenshots.projectId, projectId));
  if (input.skillIds.length > 0) {
    await tx
      .insert(projectSkills)
      .values(input.skillIds.map((skillId) => ({ projectId, skillId })));
  }
  if (input.screenshots.length > 0) {
    await tx.insert(projectScreenshots).values(
      input.screenshots.map((shot, position) => ({
        projectId,
        mediaId: shot.mediaId,
        caption: shot.caption,
        position,
      })),
    );
  }
}

export async function createProject(input: ParsedProjectInput): Promise<Project> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(projects)
      .values({ ...projectColumns(input), position: nextPosition })
      .returning();
    if (!row) throw new Error("Project insert returned no row");
    await replaceRelated(tx, row.id, input);
    return row;
  });
}

export async function updateProject(
  id: string,
  input: ParsedProjectInput,
): Promise<Project | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(projects)
      .set(projectColumns(input))
      .where(eq(projects.id, id))
      .returning();
    if (!row) return null;
    await replaceRelated(tx, id, input);
    return row;
  });
}

export async function setProjectStatus(id: string, status: PublishStatus): Promise<Project | null> {
  const publishedAt =
    status === "published" ? sql`coalesce(${projects.publishedAt}, now())` : undefined;
  const [row] = await db
    .update(projects)
    .set({ status, publishedAt })
    .where(eq(projects.id, id))
    .returning();
  return row ?? null;
}

export async function findProject(id: string): Promise<Project | null> {
  const [row] = await db.select().from(projects).where(eq(projects.id, id));
  return row ?? null;
}

export async function deleteProject(id: string): Promise<void> {
  await db.delete(projects).where(eq(projects.id, id));
}

export async function reorderProjects(ids: readonly string[]): Promise<boolean> {
  return reorderRows(projects, undefined, ids);
}

export async function findMissingSkillIds(ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: skills.id })
    .from(skills)
    .where(inArray(skills.id, [...ids]));
  const found = new Set(rows.map((row) => row.id));
  return ids.filter((id) => !found.has(id));
}

async function loadSkillsByProject(
  projectIds: readonly string[],
): Promise<Map<string, ProjectSkill[]>> {
  const byProject = new Map<string, ProjectSkill[]>();
  if (projectIds.length === 0) return byProject;
  const rows = await db
    .select({
      projectId: projectSkills.projectId,
      id: skills.id,
      name: skills.name,
      iconSlug: skills.iconSlug,
    })
    .from(projectSkills)
    .innerJoin(skills, eq(skills.id, projectSkills.skillId))
    .innerJoin(skillCategories, eq(skillCategories.id, skills.categoryId))
    .where(inArray(projectSkills.projectId, [...projectIds]))
    .orderBy(asc(skillCategories.position), asc(skills.position), asc(skills.name));
  for (const { projectId, ...skill } of rows) {
    byProject.set(projectId, [...(byProject.get(projectId) ?? []), skill]);
  }
  return byProject;
}

async function toCards(rows: readonly Project[]): Promise<ProjectCard[]> {
  const [thumbnails, skillsByProject] = await Promise.all([
    findMediaById(rows.flatMap((row) => row.thumbnailMediaId ?? [])),
    loadSkillsByProject(rows.map((row) => row.id)),
  ]);
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline,
    thumbnail: row.thumbnailMediaId ? (thumbnails[row.thumbnailMediaId] ?? null) : null,
    featured: row.featured,
    status: row.status,
    skills: skillsByProject.get(row.id) ?? [],
  }));
}

async function selectProjects(where: SQL | undefined): Promise<Project[]> {
  return db
    .select()
    .from(projects)
    .where(where)
    .orderBy(...projectOrder);
}

export async function listPublishedProjects(
  opts: { featuredOnly?: boolean } = {},
): Promise<ProjectCard[]> {
  const published = eq(projects.status, "published");
  const where = opts.featuredOnly ? and(published, eq(projects.featured, true)) : published;
  return toCards(await selectProjects(where));
}

export async function listPublishedProjectEntries(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db
    .select({ slug: projects.slug, updatedAt: projects.updatedAt })
    .from(projects)
    .where(eq(projects.status, "published"))
    .orderBy(...projectOrder);
}

export async function getPublishedProjectPreview(
  slug: string,
): Promise<{ title: string; tagline: string } | null> {
  const [row] = await db
    .select({ title: projects.title, tagline: projects.tagline })
    .from(projects)
    .where(and(eq(projects.slug, slug), eq(projects.status, "published")));
  return row ?? null;
}

export async function listAllProjects(): Promise<ProjectCard[]> {
  return toCards(await selectProjects(undefined));
}

async function findOptionalMedia(id: string | null): Promise<Media | null> {
  if (!id) return null;
  return (await findMediaById([id]))[id] ?? null;
}

async function loadScreenshots(projectId: string) {
  const rows = await db
    .select()
    .from(projectScreenshots)
    .where(eq(projectScreenshots.projectId, projectId))
    .orderBy(asc(projectScreenshots.position));
  const mediaById = await findMediaById(rows.map((row) => row.mediaId));
  return rows.flatMap((row) => {
    const shot = mediaById[row.mediaId];
    return shot ? [{ id: row.id, media: shot, caption: row.caption }] : [];
  });
}

export async function getPublishedProject(slug: string): Promise<ProjectDetail | null> {
  const [row] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.slug, slug), eq(projects.status, "published")));
  if (!row) return null;
  const [[card], demoVideo, screenshots, bodyHtml] = await Promise.all([
    toCards([row]),
    findOptionalMedia(row.demoVideoMediaId),
    loadScreenshots(row.id),
    row.body ? renderMarkdown(row.body) : null,
  ]);
  if (!card) return null;
  return {
    ...card,
    githubRepo: row.githubRepo,
    liveUrl: row.liveUrl,
    demoEmbedUrl: row.demoVideoUrl ? toEmbedUrl(row.demoVideoUrl) : null,
    demoVideo,
    bodyHtml,
    screenshots: screenshots.map(({ media, caption }) => ({ media, caption })),
  };
}

export async function getProjectForEdit(id: string): Promise<ProjectEdit | null> {
  const row = await findProject(id);
  if (!row) return null;
  const [skillRows, screenshots, thumbnail, demoVideo] = await Promise.all([
    db
      .select({ skillId: projectSkills.skillId })
      .from(projectSkills)
      .where(eq(projectSkills.projectId, id)),
    loadScreenshots(id),
    findOptionalMedia(row.thumbnailMediaId),
    findOptionalMedia(row.demoVideoMediaId),
  ]);
  return {
    project: row,
    thumbnail,
    demoVideo,
    skillIds: skillRows.map((skill) => skill.skillId),
    screenshots,
  };
}
