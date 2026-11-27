import Link from "next/link";
import { notFound } from "next/navigation";
import { UnsavedChangesProvider } from "@/components/admin/unsaved-changes";
import { env } from "@/env";
import { ProjectForm } from "@/features/projects/components/project-form";
import { ProjectStatusActions } from "@/features/projects/components/project-status-actions";
import { getProjectForEdit } from "@/features/projects/repository";
import { projectIdSchema } from "@/features/projects/schema";
import { listSkillsByCategory } from "@/features/skills/repository";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminEditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const parsedId = projectIdSchema.safeParse((await params).id);
  if (!parsedId.success) notFound();

  const [edit, groups] = await Promise.all([
    getProjectForEdit(parsedId.data),
    listSkillsByCategory(),
  ]);
  if (!edit) notFound();

  return (
    <main className="flex flex-col gap-6 p-6">
      <Link href="/admin/projects" className="underline">
        Back to projects
      </Link>
      <h1 className="text-2xl font-bold">Edit project</h1>
      <UnsavedChangesProvider>
        <ProjectStatusActions
          id={edit.project.id}
          title={edit.project.title}
          status={edit.project.status}
        />
        <ProjectForm edit={edit} groups={groups} publicBaseUrl={env.PUBLIC_MEDIA_BASE_URL} />
      </UnsavedChangesProvider>
    </main>
  );
}
