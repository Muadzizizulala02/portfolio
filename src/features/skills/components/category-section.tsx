"use client";

import { useState } from "react";
import { RowActions } from "@/components/admin/row-actions";
import { SortableList } from "@/components/admin/sortable-list";
import { useReorder } from "@/components/admin/use-reorder";
import { useRunAction } from "@/components/admin/use-run-action";
import type { Media } from "@/features/media/schema";
import { deleteCategory, reorderSkills } from "../actions";
import type { Skill, SkillCategory, SkillGroup } from "../schema";
import { CategoryForm } from "./category-form";
import { SkillForm } from "./skill-form";
import { SkillRow } from "./skill-row";

type CategorySectionProps = {
  group: SkillGroup;
  categories: readonly SkillCategory[];
  iconMedia: Readonly<Record<string, Media>>;
  publicBaseUrl: string;
  onNotice: (message: string) => void;
};

type SkillListProps = Omit<CategorySectionProps, "group"> & {
  category: SkillCategory;
  skills: readonly Skill[];
};

function SkillList({
  category,
  skills,
  categories,
  iconMedia,
  publicBaseUrl,
  onNotice,
}: SkillListProps) {
  const { items, onReorder, error } = useReorder(skills, (ids) => reorderSkills(category.id, ids));

  return (
    <>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {items.length === 0 ? <p>No skills in {category.name} yet</p> : null}
      <SortableList
        label={`Skills in ${category.name}`}
        items={items}
        itemLabel={(skill) => skill.name}
        onReorder={onReorder}
        renderItem={(skill) => (
          <SkillRow
            skill={skill}
            categories={categories}
            iconMedia={skill.iconMediaId ? (iconMedia[skill.iconMediaId] ?? null) : null}
            publicBaseUrl={publicBaseUrl}
            onNotice={onNotice}
          />
        )}
      />
    </>
  );
}

type AddSkillProps = {
  category: SkillCategory;
  categories: readonly SkillCategory[];
  publicBaseUrl: string;
  onNotice: (message: string) => void;
};

function AddSkill({ category, categories, publicBaseUrl, onNotice }: AddSkillProps) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        className="self-start rounded border px-3 py-1"
        onClick={() => setOpen(true)}
      >
        Add skill to {category.name}
      </button>
    );
  }
  return (
    <SkillForm
      categories={categories}
      defaultCategoryId={category.id}
      iconMedia={null}
      publicBaseUrl={publicBaseUrl}
      onCancel={() => setOpen(false)}
      onSaved={() => {
        setOpen(false);
        onNotice("Skill added.");
      }}
    />
  );
}

export function CategorySection(props: CategorySectionProps) {
  const { group, categories, publicBaseUrl, onNotice } = props;
  const { category } = group;
  const [renaming, setRenaming] = useState(false);
  const { run, error, pending } = useRunAction();

  return (
    <section aria-label={category.name} className="flex flex-col gap-3 rounded border p-4">
      <h3 className="text-lg font-bold">{category.name}</h3>
      <RowActions
        subject={category.name}
        editLabel="Rename"
        pending={pending}
        error={error}
        onEdit={() => setRenaming(true)}
        onDelete={() =>
          run(
            () => deleteCategory(category.id),
            () => onNotice(`Deleted ${category.name}.`),
          )
        }
      />
      {renaming ? (
        <CategoryForm
          category={category}
          onCancel={() => setRenaming(false)}
          onSaved={() => {
            setRenaming(false);
            onNotice("Category renamed.");
          }}
        />
      ) : null}
      <SkillList category={category} skills={group.skills} {...props} />
      <AddSkill
        category={category}
        categories={categories}
        publicBaseUrl={publicBaseUrl}
        onNotice={onNotice}
      />
    </section>
  );
}
