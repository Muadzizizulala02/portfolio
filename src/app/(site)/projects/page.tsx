import type { Metadata } from "next";
import { ProjectCard } from "@/components/site/project-card";
import { EmptyState, PageHeader } from "@/components/site/section";
import { listPublishedProjects } from "@/features/projects/repository";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const projects = await listPublishedProjects();
  return (
    <div className="flex flex-col gap-12">
      <PageHeader title="Projects" intro="Things I have built, and what I learned building them." />
      {projects.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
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
