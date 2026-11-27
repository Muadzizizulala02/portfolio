"use client";

import { PublishingControls } from "@/components/admin/publishing-controls";
import { deleteProject, setProjectStatus } from "../actions";
import type { PublishStatus } from "../schema";

type ProjectStatusActionsProps = { id: string; title: string; status: PublishStatus };

export function ProjectStatusActions({ id, title, status }: ProjectStatusActionsProps) {
  return (
    <PublishingControls
      id={id}
      title={title}
      status={status}
      noun="project"
      listHref="/admin/projects"
      setStatus={setProjectStatus}
      remove={deleteProject}
    />
  );
}
