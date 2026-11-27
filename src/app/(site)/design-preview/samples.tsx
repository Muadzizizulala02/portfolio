import { SimpleIcon } from "@/components/simple-icon";

type ProjectSample = { title: string; tagline: string; icon: string };
type PostSample = { title: string; excerpt: string; date: string; readMinutes: number; icon: string };
type ExperienceSample = {
  company: string;
  role: string;
  dates: string;
  description: string;
};

export function ProjectCard({ title, tagline, icon }: ProjectSample) {
  return (
    <a
      href="#cards"
      className="group flex items-start gap-4 rounded-lg border bg-surface p-4 transition-colors hover:border-muted"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-md border bg-bg text-muted group-hover:text-fg">
        <SimpleIcon slug={icon} className="size-6" />
      </span>
      <span className="flex flex-col gap-1">
        <span className="font-semibold tracking-tight">{title}</span>
        <span className="text-sm leading-snug text-muted">{tagline}</span>
      </span>
    </a>
  );
}

export function PostCard({ title, excerpt, date, readMinutes, icon }: PostSample) {
  return (
    <a href="#cards" className="group flex flex-col gap-3">
      <span className="grid aspect-[16/9] place-items-center overflow-hidden rounded-lg border bg-surface text-muted">
        <SimpleIcon slug={icon} className="size-10 transition-transform group-hover:scale-105" />
      </span>
      <span className="text-lg font-semibold tracking-tight underline-offset-4 group-hover:underline group-hover:decoration-accent">
        {title}
      </span>
      <span className="text-[0.9375rem] leading-relaxed text-muted">{excerpt}</span>
      <span className="flex gap-3 font-mono text-xs text-muted">
        <time dateTime="2026-10-14">{date}</time>
        <span>{readMinutes} min read</span>
      </span>
    </a>
  );
}

export function ExperienceItem({ company, role, dates, description }: ExperienceSample) {
  return (
    <li className="relative flex gap-4 pb-10 last:pb-0 before:absolute before:top-14 before:bottom-2 before:left-6 before:w-px before:bg-border last:before:hidden">
      <span className="font-display grid size-12 shrink-0 place-items-center rounded-full border bg-surface text-lg font-bold">
        {company.charAt(0)}
      </span>
      <div className="flex flex-col gap-1 pt-1">
        <h3 className="font-semibold tracking-tight">{company}</h3>
        <p className="text-[0.9375rem]">{role}</p>
        <p className="font-mono text-xs text-muted">{dates}</p>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{description}</p>
      </div>
    </li>
  );
}

export function SkillChip({ slug, name }: { slug: string; name: string }) {
  return (
    <li className="inline-flex items-center gap-2 rounded-full border bg-surface py-1.5 pr-3.5 pl-2.5 text-sm">
      <SimpleIcon slug={slug} className="size-4 text-muted" />
      {name}
    </li>
  );
}
