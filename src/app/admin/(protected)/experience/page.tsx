import { env } from "@/env";
import { ExperienceManager } from "@/features/experience/components/experience-manager";
import { listExperiences } from "@/features/experience/repository";
import { findMediaById } from "@/features/media/repository";
import { requireOwner } from "@/lib/auth/owner";

export default async function AdminExperiencePage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const experiences = await listExperiences();
  const logos = await findMediaById(experiences.flatMap((entry) => entry.logoMediaId ?? []));

  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Experience</h1>
      <ExperienceManager
        experiences={experiences}
        logos={logos}
        publicBaseUrl={env.PUBLIC_MEDIA_BASE_URL}
      />
    </main>
  );
}
