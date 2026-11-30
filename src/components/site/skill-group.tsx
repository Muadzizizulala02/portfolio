import { SimpleIcon } from "@/components/simple-icon";
import { MediaImage } from "@/features/media/components/media-image";
import type { Media } from "@/features/media/schema";
import type { Skill, SkillGroup as SkillGroupData } from "@/features/skills/schema";
import { ExternalLink } from "./external-link";

type SkillGroupProps = {
  group: SkillGroupData;
  icons: Readonly<Record<string, Media>>;
};

const chipClass =
  "inline-flex items-center gap-2 rounded-full border bg-surface py-1.5 pr-3.5 pl-2.5 text-sm";

function SkillIcon({ skill, icon }: { skill: Skill; icon: Media | undefined }) {
  if (skill.iconSlug) {
    return (
      <span aria-hidden="true">
        <SimpleIcon slug={skill.iconSlug} className="size-4 text-muted" />
      </span>
    );
  }
  return icon ? (
    <MediaImage media={icon} sizes="16px" alt="" className="size-4 object-contain" />
  ) : null;
}

function SkillChip({ skill, icon }: { skill: Skill; icon: Media | undefined }) {
  const content = (
    <>
      <SkillIcon skill={skill} icon={icon} />
      {skill.name}
      {skill.note ? <span className="sr-only">: {skill.note}</span> : null}
    </>
  );
  return (
    <li title={skill.note ?? undefined}>
      {skill.url ? (
        <ExternalLink
          href={skill.url}
          className={`${chipClass} transition-colors hover:border-muted`}
        >
          {content}
        </ExternalLink>
      ) : (
        <span className={chipClass}>{content}</span>
      )}
    </li>
  );
}

export function SkillGroup({ group, icons }: SkillGroupProps) {
  const headingId = `skills-${group.category.id}`;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h3 id={headingId} className="text-sm font-medium text-muted">
        {group.category.name}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {group.skills.map((skill) => (
          <SkillChip
            key={skill.id}
            skill={skill}
            icon={skill.iconMediaId ? icons[skill.iconMediaId] : undefined}
          />
        ))}
      </ul>
    </section>
  );
}
