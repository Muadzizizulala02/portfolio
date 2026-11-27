"use client";

import Link from "next/link";
import { useState } from "react";
import type { Skill, SkillGroup } from "@/features/skills/schema";
import { MAX_SKILLS } from "../schema";

type SkillMultiselectProps = {
  groups: readonly SkillGroup[];
  selectedIds: readonly string[];
  errors?: readonly string[];
  onChange?: () => void;
};

function toggled(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
}

type SkillCheckboxProps = {
  skill: Skill;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
};

function SkillCheckbox({ skill, checked, disabled, onToggle }: SkillCheckboxProps) {
  return (
    <li>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="skillIds"
          value={skill.id}
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
        />
        {skill.name}
      </label>
    </li>
  );
}

type CategoryGroupProps = {
  group: SkillGroup;
  selected: ReadonlySet<string>;
  atLimit: boolean;
  onToggle: (id: string) => void;
};

function CategoryGroup({ group, selected, atLimit, onToggle }: CategoryGroupProps) {
  const headingId = `skill-group-${group.category.id}`;
  return (
    <div role="group" aria-labelledby={headingId}>
      <p id={headingId} className="text-sm font-medium text-neutral-700">
        {group.category.name}
      </p>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {group.skills.map((skill) => (
          <SkillCheckbox
            key={skill.id}
            skill={skill}
            checked={selected.has(skill.id)}
            disabled={atLimit && !selected.has(skill.id)}
            onToggle={() => onToggle(skill.id)}
          />
        ))}
      </ul>
    </div>
  );
}

export function SkillMultiselect({
  groups,
  selectedIds,
  errors = [],
  onChange,
}: SkillMultiselectProps) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(selectedIds));
  const populated = groups.filter((group) => group.skills.length > 0);

  function toggle(id: string): void {
    setSelected((current) => toggled(current, id));
    onChange?.();
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded border p-3">
      <legend className="px-1 font-medium">Tech stack</legend>
      {populated.length === 0 ? (
        <p>
          No skills yet.{" "}
          <Link href="/admin/skills" className="underline">
            Add skills
          </Link>
        </p>
      ) : null}
      {populated.map((group) => (
        <CategoryGroup
          key={group.category.id}
          group={group}
          selected={selected}
          atLimit={selected.size >= MAX_SKILLS}
          onToggle={toggle}
        />
      ))}
      <p role="status" className="text-sm text-neutral-600">
        {selected.size} of {MAX_SKILLS} selected
      </p>
      {errors.length > 0 ? (
        <ul role="alert" className="text-sm text-red-700">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </fieldset>
  );
}
