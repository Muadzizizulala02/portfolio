import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { MarkdownBody } from "@/components/markdown-body";
import { SimpleIcon } from "@/components/simple-icon";
import { ExternalLink } from "@/components/site/external-link";
import { ScreenshotGallery } from "@/components/site/screenshot-gallery";
import { Section } from "@/components/site/section";
import { VideoEmbed } from "@/components/site/video-embed";
import { RepoStatsBadge } from "@/features/github/components/repo-stats-badge";
import { MediaVideo } from "@/features/media/components/media-video";
import { mediaUrl } from "@/features/media/url";
import { getPublishedProject } from "@/features/projects/repository";
import type { ProjectDetail } from "@/features/projects/schema";
import { NOT_FOUND_METADATA, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

type ProjectPageProps = { params: Promise<{ slug: string }> };

// generateMetadata and the page read the same Project within one request.
const loadProject = cache(getPublishedProject);

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await loadProject(slug);
  if (!project) return NOT_FOUND_METADATA;
  return pageMetadata({
    title: project.title,
    description: project.tagline,
    path: `/projects/${project.slug}`,
  });
}

const linkClass = "text-[0.9375rem] text-accent underline-offset-4 hover:underline";

function ProjectLinks({ project }: { project: ProjectDetail }) {
  if (!project.liveUrl && !project.githubRepo) return null;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
        {project.liveUrl ? (
          <ExternalLink href={project.liveUrl} className={linkClass}>
            Live site
          </ExternalLink>
        ) : null}
        {project.githubRepo ? (
          <ExternalLink href={`https://github.com/${project.githubRepo}`} className={linkClass}>
            Source on GitHub
          </ExternalLink>
        ) : null}
      </div>
      {project.githubRepo ? (
        <Suspense fallback={<span aria-hidden="true" className="block h-5" />}>
          <span className="text-muted">
            <RepoStatsBadge repo={project.githubRepo} />
          </span>
        </Suspense>
      ) : null}
    </div>
  );
}

function ProjectHeader({ project }: { project: ProjectDetail }) {
  return (
    <header className="flex flex-col gap-5">
      <h1 className="font-display text-4xl font-bold sm:text-display">{project.title}</h1>
      <p className="text-lg leading-relaxed text-muted">{project.tagline}</p>
      <ProjectLinks project={project} />
    </header>
  );
}

function TechStack({ project }: { project: ProjectDetail }) {
  if (project.skills.length === 0) return null;
  return (
    <Section id="stack" title="Tech stack">
      <ul className="flex flex-wrap justify-center gap-2">
        {project.skills.map((skill) => (
          <li
            key={skill.id}
            className="inline-flex items-center gap-2 rounded-full border bg-surface py-1.5 pr-3.5 pl-2.5 text-sm"
          >
            {skill.iconSlug ? (
              <span aria-hidden="true">
                <SimpleIcon slug={skill.iconSlug} className="size-4 text-muted" />
              </span>
            ) : null}
            {skill.name}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Demo({ project }: { project: ProjectDetail }) {
  const { demoVideo, demoEmbedUrl, title } = project;
  if (!demoVideo && !demoEmbedUrl) return null;
  const label = `${title} demo video`;
  return (
    <Section id="demo" title="Demo">
      {demoVideo ? (
        <MediaVideo src={mediaUrl(demoVideo)} title={label} />
      ) : (
        <VideoEmbed src={demoEmbedUrl!} title={label} />
      )}
    </Section>
  );
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const project = await loadProject((await params).slug);
  if (!project) notFound();
  return (
    <article className="mx-auto flex w-full max-w-4xl flex-col gap-8 text-center">
      <ProjectHeader project={project} />
      {project.bodyHtml ? (
        <MarkdownBody html={project.bodyHtml} className="prose mx-auto max-w-[35rem] text-left" />
      ) : null}
      <TechStack project={project} />
      <ScreenshotGallery
        cover={project.thumbnail}
        screenshots={project.screenshots}
        title={project.title}
      />
      <Demo project={project} />
    </article>
  );
}
