import type { Experience } from "@/features/experience/schema";
import { MediaImage } from "@/features/media/components/media-image";
import type { Media } from "@/features/media/schema";
import { formatMonthYear } from "@/lib/date";
import { ExternalLink } from "./external-link";

type ExperienceTimelineProps = {
  experiences: readonly Experience[];
  logos: Readonly<Record<string, Media>>;
};

function CompanyLogo({ company, logo }: { company: string; logo: Media | undefined }) {
  return (
    <span className="font-display grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border bg-surface text-lg font-bold">
      {logo ? (
        <MediaImage media={logo} sizes="48px" alt="" className="size-full object-contain p-1.5" />
      ) : (
        <span aria-hidden="true">{company.charAt(0)}</span>
      )}
    </span>
  );
}

function Dates({ start, end }: { start: string; end: string | null }) {
  return (
    <p className="font-mono text-xs text-muted">
      <time dateTime={start.slice(0, 7)}>{formatMonthYear(start)}</time>
      {" – "}
      {end ? <time dateTime={end.slice(0, 7)}>{formatMonthYear(end)}</time> : "Present"}
    </p>
  );
}

function ExperienceItem({ experience, logo }: { experience: Experience; logo?: Media }) {
  const { company, companyUrl, role, startDate, endDate, description } = experience;
  return (
    <li className="relative flex gap-4 pb-10 last:pb-0 before:absolute before:top-14 before:bottom-2 before:left-6 before:w-px before:bg-border last:before:hidden">
      <CompanyLogo company={company} logo={logo} />
      <div className="flex flex-col gap-1 pt-1">
        <h3 className="font-semibold tracking-tight">
          {companyUrl ? (
            <ExternalLink
              href={companyUrl}
              className="underline-offset-4 hover:underline hover:decoration-accent"
            >
              {company}
            </ExternalLink>
          ) : (
            company
          )}
        </h3>
        <p className="text-[0.9375rem]">{role}</p>
        <Dates start={startDate} end={endDate} />
        <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line text-muted">
          {description}
        </p>
      </div>
    </li>
  );
}

export function ExperienceTimeline({ experiences, logos }: ExperienceTimelineProps) {
  return (
    <ol>
      {experiences.map((experience) => (
        <ExperienceItem
          key={experience.id}
          experience={experience}
          logo={experience.logoMediaId ? logos[experience.logoMediaId] : undefined}
        />
      ))}
    </ol>
  );
}
