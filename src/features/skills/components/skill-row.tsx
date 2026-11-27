"use client";

import { useState } from "react";
import { RowActions } from "@/components/admin/row-actions";
import { useRunAction } from "@/components/admin/use-run-action";
import type { Media } from "@/features/media/schema";
import { deleteSkill } from "../actions";
import type { Skill, SkillCategory } from "../schema";
import { SkillForm } from "./skill-form";

type SkillRowProps = {
  skill: Skill;
  categories: readonly SkillCategory[];
  iconMedia: Media | null;
  publicBaseUrl: string;
  onNotice: (message: string) => void;
};

function iconSummary(skill: Skill): string {
  if (skill.iconSlug) return `Icon: ${skill.iconSlug}`;
  if (skill.iconMediaId) return "Icon: uploaded image";
  return "No icon";
}

export function SkillRow({ skill, categories, iconMedia, publicBaseUrl, onNotice }: SkillRowProps) {
  const [editing, setEditing] = useState(false);
  const { run, error, pending } = useRunAction();

  if (editing) {
    return (
      <SkillForm
        categories={categories}
        defaultCategoryId={skill.categoryId}
        skill={skill}
        iconMedia={iconMedia}
        publicBaseUrl={publicBaseUrl}
        onSaved={() => {
          setEditing(false);
          onNotice(`Saved ${skill.name}.`);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="font-medium">{skill.name}</p>
      {skill.note ? <p className="text-sm">{skill.note}</p> : null}
      {skill.url ? <p className="text-sm break-all">{skill.url}</p> : null}
      <p className="text-sm text-neutral-600">{iconSummary(skill)}</p>
      <RowActions
        subject={skill.name}
        pending={pending}
        error={error}
        onEdit={() => setEditing(true)}
        onDelete={() =>
          run(
            () => deleteSkill(skill.id),
            () => onNotice(`Deleted ${skill.name}.`),
          )
        }
      />
    </div>
  );
}
