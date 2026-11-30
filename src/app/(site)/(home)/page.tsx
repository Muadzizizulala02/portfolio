import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CertificateList } from "@/components/site/certificate-list";
import {
  ContributionsFallback,
  ContributionsSection,
} from "@/components/site/contributions-section";
import { ExperienceTimeline } from "@/components/site/experience-timeline";
import { Hero } from "@/components/site/hero";
import { ProjectCard } from "@/components/site/project-card";
import { PageHeader, Section } from "@/components/site/section";
import { SocialLinks } from "@/components/site/social-links";
import { listCertificates } from "@/features/certificates/repository";
import type { Certificate } from "@/features/certificates/schema";
import { listExperiences } from "@/features/experience/repository";
import type { Experience } from "@/features/experience/schema";
import { githubUsername } from "@/features/github/username";
import { findMediaById } from "@/features/media/repository";
import type { Media } from "@/features/media/schema";
import { getCachedProfile } from "@/features/profile/cached";
import { FALLBACK_OWNER_NAME } from "@/features/profile/owner-name";
import { listSocialLinks } from "@/features/profile/repository";
import { listPublishedProjects } from "@/features/projects/repository";
import type { ProjectCard as ProjectCardData } from "@/features/projects/schema";
import { SITE_DESCRIPTION, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getCachedProfile();
  const name = profile?.name ?? FALLBACK_OWNER_NAME;
  return {
    ...pageMetadata({
      title: name,
      description: profile?.headline || SITE_DESCRIPTION,
      path: "/",
    }),
    title: { absolute: name },
  };
}

function ExperienceSection({
  experiences,
  logos,
}: {
  experiences: Experience[];
  logos: Record<string, Media>;
}) {
  if (experiences.length === 0) return null;
  // The list is taken out of flow on large screens, so the introduction alone sets the row height.
  return (
    <div
      data-home-section="experience"
      className="lg:relative lg:col-start-2 lg:row-start-1 lg:min-h-[26rem]"
    >
      <div className="lg:absolute lg:inset-0 lg:[&>section]:h-full lg:[&>section]:border-t-0 lg:[&>section]:pt-0">
        <Section id="experience" title="Experience">
          <div
            role="group"
            aria-labelledby="experience-title"
            tabIndex={0}
            className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-4"
          >
            <ExperienceTimeline experiences={experiences} logos={logos} />
          </div>
        </Section>
      </div>
    </div>
  );
}

type FeaturedProjectsProps = { projects: ProjectCardData[]; first: boolean };

function FeaturedProjects({ projects, first }: FeaturedProjectsProps) {
  if (projects.length === 0) return null;
  return (
    <div
      data-home-section="projects"
      className={`lg:col-start-2 ${first ? "lg:row-start-1 lg:[&>section]:border-t-0 lg:[&>section]:pt-0" : ""}`}
    >
      <Section id="projects" title="Featured projects">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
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
    <div data-home-section="contributions" className="empty:hidden">
      <Suspense fallback={<ContributionsFallback />}>
        <ContributionsSection username={username} />
      </Suspense>
    </div>
  );
}

function Certificates({ certificates }: { certificates: Certificate[] }) {
  if (certificates.length === 0) return null;
  return (
    <div data-home-section="certificates">
      <Section id="certificates" title="Certificates">
        <CertificateList certificates={certificates} />
      </Section>
    </div>
  );
}

export default async function HomePage() {
  const profile = await getCachedProfile();
  if (!profile) return <PageHeader title="Portfolio coming soon" intro="Check back shortly." />;

  const [links, experiences, projects, certificates] = await Promise.all([
    listSocialLinks(),
    listExperiences(),
    listPublishedProjects({ featuredOnly: true }),
    listCertificates(),
  ]);
  const media = await findMediaById(
    [
      profile.avatarMediaId,
      profile.resumeMediaId,
      ...experiences.map((item) => item.logoMediaId),
    ].flatMap((id) => id ?? []),
  );
  const avatar = profile.avatarMediaId ? (media[profile.avatarMediaId] ?? null) : null;
  const resumeMedia = profile.resumeMediaId ? media[profile.resumeMediaId] : undefined;
  const resume = resumeMedia?.kind === "file" ? resumeMedia : null;

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-x-16">
      <div
        data-home-column="intro"
        className="flex min-w-0 flex-col gap-8 lg:col-start-1 lg:row-start-1 lg:self-start"
      >
        <div data-home-section="hero" className="flex flex-col gap-6">
          <Hero profile={profile} avatar={avatar} resume={resume} />
          <SocialLinks links={links} />
        </div>
        <Contributions username={githubUsername()} />
        <Certificates certificates={certificates} />
      </div>
      <div data-home-column="work" className="contents">
        <ExperienceSection experiences={experiences} logos={media} />
        <FeaturedProjects projects={projects} first={experiences.length === 0} />
      </div>
    </div>
  );
}
