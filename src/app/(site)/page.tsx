import Link from "next/link";
import { Suspense } from "react";
import {
  ContributionsFallback,
  ContributionsSection,
} from "@/components/site/contributions-section";
import { ExperienceTimeline } from "@/components/site/experience-timeline";
import { Hero } from "@/components/site/hero";
import { ProjectCard } from "@/components/site/project-card";
import { PageHeader, Section } from "@/components/site/section";
import { SocialLinks } from "@/components/site/social-links";
import { listExperiences } from "@/features/experience/repository";
import type { Experience } from "@/features/experience/schema";
import { githubUsername } from "@/features/github/username";
import { findMediaById } from "@/features/media/repository";
import type { Media } from "@/features/media/schema";
import { getProfile, listSocialLinks } from "@/features/profile/repository";
import { listPublishedProjects } from "@/features/projects/repository";
import type { ProjectCard as ProjectCardData } from "@/features/projects/schema";

export const dynamic = "force-dynamic";

function ExperienceSection({
  experiences,
  logos,
}: {
  experiences: Experience[];
  logos: Record<string, Media>;
}) {
  if (experiences.length === 0) return null;
  return (
    <div data-home-section="experience">
      <Section id="experience" title="Experience">
        <ExperienceTimeline experiences={experiences} logos={logos} />
      </Section>
    </div>
  );
}

function FeaturedProjects({ projects }: { projects: ProjectCardData[] }) {
  if (projects.length === 0) return null;
  return (
    <div data-home-section="projects">
      <Section id="projects" title="Featured projects">
        <div className="grid gap-3 sm:grid-cols-2">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
        <Link
          href="/projects"
          className="self-start text-[0.9375rem] text-accent underline-offset-4 hover:underline"
        >
          All projects
        </Link>
      </Section>
    </div>
  );
}

function Contributions({ username }: { username: string | null }) {
  if (!username) return null;
  return (
    <div data-home-section="contributions">
      <Suspense fallback={<ContributionsFallback />}>
        <ContributionsSection username={username} />
      </Suspense>
    </div>
  );
}

export default async function HomePage() {
  const profile = await getProfile();
  if (!profile) return <PageHeader title="Portfolio coming soon" intro="Check back shortly." />;

  const [links, experiences, projects] = await Promise.all([
    listSocialLinks(),
    listExperiences(),
    listPublishedProjects({ featuredOnly: true }),
  ]);
  const media = await findMediaById(
    [profile.avatarMediaId, ...experiences.map((item) => item.logoMediaId)].flatMap(
      (id) => id ?? [],
    ),
  );
  const avatar = profile.avatarMediaId ? (media[profile.avatarMediaId] ?? null) : null;

  return (
    <div className="flex flex-col gap-16">
      <div data-home-section="hero" className="flex flex-col gap-6">
        <Hero profile={profile} avatar={avatar} />
        <SocialLinks links={links} />
      </div>
      <Contributions username={githubUsername()} />
      <ExperienceSection experiences={experiences} logos={media} />
      <FeaturedProjects projects={projects} />
    </div>
  );
}
