import Link from "next/link";
import { SimpleIcon } from "@/components/simple-icon";
import { MediaImage } from "@/features/media/components/media-image";
import type { ProjectCard as ProjectCardData } from "@/features/projects/schema";
import { DetailPending } from "./detail-pending";

type ProjectCardProps = {
  project: ProjectCardData;
  headingLevel?: 2 | 3;
};

function Tile({ project }: { project: ProjectCardData }) {
  const icon = project.skills.find((skill) => skill.iconSlug)?.iconSlug;
  return (
    <span
      data-slot="tile"
      className="font-display grid size-12 shrink-0 place-items-center overflow-hidden rounded-md border bg-bg text-lg font-bold text-muted group-hover:text-fg"
    >
      {project.thumbnail ? (
        <MediaImage
          media={project.thumbnail}
          sizes="48px"
          alt=""
          className="size-full object-contain"
        />
      ) : icon ? (
        <span aria-hidden="true">
          <SimpleIcon slug={icon} className="size-6" />
        </span>
      ) : (
        <span aria-hidden="true">{project.title.charAt(0)}</span>
      )}
    </span>
  );
}

export function ProjectCard({ project, headingLevel = 3 }: ProjectCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <Link
      href={`/projects/${project.slug}`}
      className="group flex items-start gap-4 rounded-lg border bg-surface p-4 transition-colors hover:border-muted"
    >
      <Tile project={project} />
      <span className="flex min-w-0 flex-col gap-1">
        <Heading className="font-semibold tracking-tight">{project.title}</Heading>
        <span className="text-sm leading-snug text-muted">{project.tagline}</span>
        {project.skills.length > 0 ? (
          <ul
            aria-label="Tech stack"
            className="mt-1 flex flex-wrap gap-x-2 font-mono text-xs text-muted"
          >
            {project.skills.map((skill) => (
              <li key={skill.id}>{skill.name}</li>
            ))}
          </ul>
        ) : null}
      </span>
      <DetailPending />
    </Link>
  );
}
