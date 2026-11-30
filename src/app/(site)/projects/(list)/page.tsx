import type { Metadata } from "next";
import { ProjectCard } from "@/components/site/project-card";
import { EmptyState, PageHeader } from "@/components/site/section";
import { listPublishedProjects } from "@/features/projects/repository";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

const INTRO = "Things I have built, and what I learned building them.";

export function generateMetadata(): Metadata {
  return pageMetadata({ title: "Projects", description: INTRO, path: "/projects" });
}

export default async function ProjectsPage() {
  const projects = await listPublishedProjects();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Projects" intro={INTRO} />
      {projects.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} headingLevel={2} />
          ))}
        </div>
      ) : (
        <EmptyState>No projects published yet.</EmptyState>
      )}
    </div>
  );
}
