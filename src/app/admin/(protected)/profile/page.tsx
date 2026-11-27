import { env } from "@/env";
import { findMedia } from "@/features/media/repository";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { SocialLinksEditor } from "@/features/profile/components/social-links-editor";
import { getProfile, listSocialLinks } from "@/features/profile/repository";
import { EMPTY_PROFILE_VALUES } from "@/features/profile/schema";
import { requireOwner } from "@/lib/auth/owner";

async function findOptionalMedia(id: string | null | undefined) {
  return id ? ((await findMedia(id)) ?? null) : null;
}

export default async function AdminProfilePage() {
  // Layouts don't re-render on client navigation, so every page re-checks
  await requireOwner();

  const [profile, links] = await Promise.all([getProfile(), listSocialLinks()]);
  const [avatar, resume] = await Promise.all([
    findOptionalMedia(profile?.avatarMediaId),
    findOptionalMedia(profile?.resumeMediaId),
  ]);

  return (
    <main className="flex flex-col gap-10 p-6">
      <section aria-labelledby="profile-heading" className="flex flex-col gap-4">
        <h1 id="profile-heading" className="text-2xl font-bold">
          Profile
        </h1>
        <ProfileForm
          initial={profile ?? EMPTY_PROFILE_VALUES}
          avatar={avatar}
          resume={resume}
          publicBaseUrl={env.PUBLIC_MEDIA_BASE_URL}
        />
      </section>
      <section aria-labelledby="links-heading" className="flex flex-col gap-4">
        <h2 id="links-heading" className="text-xl font-bold">
          Social links
        </h2>
        <SocialLinksEditor initialLinks={links} />
      </section>
    </main>
  );
}
