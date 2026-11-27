import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MarkdownBody } from "@/components/markdown-body";
import { renderMarkdown } from "@/lib/markdown";
import { ContributionSample } from "./contribution-sample";
import { ReactionSample } from "./reaction-sample";
import { ExperienceItem, PostCard, ProjectCard, SkillChip } from "./samples";
import { ColorSwatches, TypeScale } from "./tokens";

export const metadata: Metadata = {
  title: "Design preview",
  robots: { index: false, follow: false },
};

const SAMPLE_MARKDOWN = `## Why the queue lives in Postgres

Background jobs share the database the app already runs on, so a failed deploy never strands work in a separate broker. See [the Postgres docs](https://www.postgresql.org/docs/) for \`SKIP LOCKED\`.

- Jobs are claimed with a single \`UPDATE ... RETURNING\`
- Retries back off exponentially

> Fewer moving parts beat a faster queue at this scale.

\`\`\`ts
export async function claimJob(db: Db): Promise<Job | null> {
  const [job] = await db.execute(sql\`
    update jobs set locked_at = now()
    where id = (select id from jobs where locked_at is null limit 1 for update skip locked)
    returning *\`);
  return job ?? null; // nothing to do
}
\`\`\`
`;

const SKILLS = [
  { slug: "typescript", name: "TypeScript" },
  { slug: "nextdotjs", name: "Next.js" },
  { slug: "postgresql", name: "PostgreSQL" },
  { slug: "docker", name: "Docker" },
  { slug: "tailwindcss", name: "Tailwind CSS" },
] as const;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-6 border-t pt-10">
      <h2 id={`${id}-title`} className="text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Hero() {
  return (
    <header className="flex flex-col gap-5">
      <h1 className="font-display text-4xl font-bold sm:text-display">Design preview</h1>
      <p className="text-lg leading-relaxed text-muted">
        Every token and shared component in the active theme. Use the toggle in the header to
        compare light and dark. This page goes away once the design is approved.
      </p>
    </header>
  );
}

function CardsSection() {
  return (
    <Section id="cards" title="Project and Post cards">
      <div className="grid gap-3 sm:grid-cols-2">
        <ProjectCard title="Ledgerline" tagline="Self-hosted invoicing with Stripe sync" icon="stripe" />
        <ProjectCard title="Tidewatch" tagline="Uptime checks that page you only once" icon="go" />
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        <PostCard
          title="Why the queue lives in Postgres"
          excerpt="Dropping Redis from a side project and what it cost in throughput."
          date="14 Oct 2026"
          readMinutes={6}
          icon="postgresql"
        />
        <PostCard
          title="Image uploads without a CDN bill"
          excerpt="Resizing with sharp at upload time and serving from object storage."
          date="2 Sept 2026"
          readMinutes={9}
          icon="minio"
        />
      </div>
    </Section>
  );
}

function ExperienceSection() {
  return (
    <Section id="experience" title="Experience">
      <ol>
        <ExperienceItem
          company="Northwind Labs"
          role="Senior Software Engineer"
          dates="Mar 2024 – Present"
          description="Leads the billing platform team and owns the migration off a legacy monolith."
        />
        <ExperienceItem
          company="Brightpath"
          role="Full-stack Developer"
          dates="Jun 2021 – Feb 2024"
          description="Built the customer dashboard and the reporting API used by 40 partner schools."
        />
      </ol>
    </Section>
  );
}

export default async function DesignPreviewPage() {
  const html = await renderMarkdown(SAMPLE_MARKDOWN);

  return (
    <div className="flex flex-col gap-16">
      <Hero />
      <Section id="type" title="Type scale">
        <TypeScale />
      </Section>
      <Section id="colors" title="Color tokens">
        <ColorSwatches />
      </Section>
      <CardsSection />
      <ExperienceSection />
      <Section id="skills" title="Skills">
        <ul className="flex flex-wrap gap-2">
          {SKILLS.map((skill) => (
            <SkillChip key={skill.slug} {...skill} />
          ))}
        </ul>
      </Section>
      <Section id="reactions" title="Reactions">
        <ReactionSample />
        <p className="text-sm text-muted">Heart is pressed, celebration is busy.</p>
      </Section>
      <Section id="markdown" title="Markdown and code">
        <MarkdownBody html={html} className="prose" />
      </Section>
      <Section id="contributions" title="Contribution levels">
        <ContributionSample />
      </Section>
    </div>
  );
}
