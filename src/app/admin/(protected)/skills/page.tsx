import { env } from "@/env";
import { findMediaById } from "@/features/media/repository";
import { SkillsManager } from "@/features/skills/components/skills-manager";
import { listSkillsByCategory } from "@/features/skills/repository";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminSkillsPage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const groups = await listSkillsByCategory();
  const iconIds = groups.flatMap((group) =>
    group.skills.flatMap((skill) => skill.iconMediaId ?? []),
  );
  const iconMedia = await findMediaById(iconIds);

  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Skills</h1>
      <SkillsManager
        groups={groups}
        iconMedia={iconMedia}
        publicBaseUrl={env.PUBLIC_MEDIA_BASE_URL}
      />
    </main>
  );
}
