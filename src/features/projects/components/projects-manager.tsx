"use client";

import Link from "next/link";
import { SortableList } from "@/components/admin/sortable-list";
import { useReorder } from "@/components/admin/use-reorder";
import { reorderProjects } from "../actions";
import type { ProjectCard } from "../schema";
import { NewProjectForm } from "./new-project-form";

type ProjectsManagerProps = { projects: readonly ProjectCard[] };

const badgeClass = "rounded border px-2 py-0.5 text-sm";

function ProjectRow({ project }: { project: ProjectCard }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/admin/projects/${project.id}`} className="font-bold underline">
          {project.title}
        </Link>
        <span className={badgeClass}>{project.status === "published" ? "Published" : "Draft"}</span>
        {project.featured ? <span className={badgeClass}>Featured</span> : null}
      </div>
      {project.tagline ? <p className="text-sm">{project.tagline}</p> : null}
    </div>
  );
}

export function ProjectsManager({ projects }: ProjectsManagerProps) {
  const { items, onReorder, error } = useReorder(projects, reorderProjects);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <section aria-labelledby="new-project-heading" className="flex flex-col gap-3">
        <h2 id="new-project-heading" className="text-xl font-bold">
          New project
        </h2>
        <NewProjectForm />
      </section>
      <section aria-labelledby="projects-heading" className="flex flex-col gap-3">
        <h2 id="projects-heading" className="text-xl font-bold">
          Projects
        </h2>
        {error ? (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        ) : null}
        {items.length === 0 ? <p>No projects yet</p> : null}
        <SortableList
          label="Projects"
          items={items}
          itemLabel={(project) => project.title}
          onReorder={onReorder}
          renderItem={(project) => <ProjectRow project={project} />}
        />
      </section>
    </div>
  );
}
