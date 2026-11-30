import type { Metadata } from "next";
import { MarkdownBody } from "@/components/markdown-body";
import { PageHeader, Section } from "@/components/site/section";
import { SkillGroup } from "@/components/site/skill-group";
import { findMediaById } from "@/features/media/repository";
import type { Media } from "@/features/media/schema";
import { mediaUrl } from "@/features/media/url";
import { getCachedProfile } from "@/features/profile/cached";
import type { Profile } from "@/features/profile/schema";
import { listSkillsByCategory } from "@/features/skills/repository";
import { renderMarkdown } from "@/lib/markdown";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getCachedProfile();
  return pageMetadata({ title: "About", description: profile?.headline, path: "/about" });
}

async function renderOptional(md: string | undefined): Promise<string | null> {
  return md?.trim() ? renderMarkdown(md) : null;
}

function ResumeLink({ resume }: { resume: Media }) {
  return (
    <a
      href={mediaUrl(resume)}
      download
      className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90"
    >
      Download résumé <span className="text-xs opacity-80">(PDF)</span>
    </a>
  );
}

function mediaIds(profile: Profile | null, iconIds: (string | null)[]): string[] {
  return [profile?.resumeMediaId ?? null, ...iconIds].flatMap((id) => id ?? []);
}

export default async function AboutPage() {
  const [profile, groups] = await Promise.all([getCachedProfile(), listSkillsByCategory()]);
  const nonEmptyGroups = groups.filter((group) => group.skills.length > 0);
  const iconIds = nonEmptyGroups.flatMap((group) => group.skills.map((skill) => skill.iconMediaId));
  const [media, bioHtml, focusHtml] = await Promise.all([
    findMediaById(mediaIds(profile, iconIds)),
    renderOptional(profile?.bio),
    renderOptional(profile?.currentFocus),
  ]);
  const resumeMedia = profile?.resumeMediaId ? media[profile.resumeMediaId] : undefined;
  const resume = resumeMedia?.kind === "file" ? resumeMedia : undefined;

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
      <div data-about-column="intro" className="flex min-w-0 flex-col gap-8">
        <PageHeader title="About" intro={profile?.headline} />
        {bioHtml ? <MarkdownBody html={bioHtml} className="prose max-w-[35rem]" /> : null}
        {resume ? (
          <div>
            <ResumeLink resume={resume} />
          </div>
        ) : null}
      </div>
      <div
        data-about-column="details"
        className="flex min-w-0 flex-col gap-8 lg:[&>:first-child]:border-t-0 lg:[&>:first-child]:pt-0"
      >
        {focusHtml ? (
          <Section id="focus" title="Current focus">
            <MarkdownBody html={focusHtml} className="prose max-w-[35rem]" />
          </Section>
        ) : null}
        {nonEmptyGroups.length > 0 ? (
          <Section id="skills" title="Skills">
            {nonEmptyGroups.map((group) => (
              <SkillGroup key={group.category.id} group={group} icons={media} />
            ))}
          </Section>
        ) : null}
      </div>
    </div>
  );
}
