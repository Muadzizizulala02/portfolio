import { ProjectsManager } from "@/features/projects/components/projects-manager";
import { listAllProjects } from "@/features/projects/repository";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminProjectsPage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const projects = await listAllProjects();

  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Projects</h1>
      <ProjectsManager projects={projects} />
    </main>
  );
}
