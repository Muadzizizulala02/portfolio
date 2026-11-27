"use client";

import { useState } from "react";
import { SortableList } from "@/components/admin/sortable-list";
import { useReorder } from "@/components/admin/use-reorder";
import type { Media } from "@/features/media/schema";
import { reorderCategories } from "../actions";
import type { SkillGroup } from "../schema";
import { CategoryForm } from "./category-form";
import { CategorySection } from "./category-section";

type SkillsManagerProps = {
  groups: readonly SkillGroup[];
  iconMedia: Readonly<Record<string, Media>>;
  publicBaseUrl: string;
};

export function SkillsManager({ groups, iconMedia, publicBaseUrl }: SkillsManagerProps) {
  const [notice, setNotice] = useState("");
  const [newCategoryKey, setNewCategoryKey] = useState(0);
  const entries = groups.map((group) => ({ ...group, id: group.category.id }));
  const categories = groups.map((group) => group.category);
  const { items, onReorder, error } = useReorder(entries, reorderCategories);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p role="status">{notice}</p>
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
      <CategoryForm
        key={newCategoryKey}
        onSaved={() => {
          setNewCategoryKey((key) => key + 1);
          setNotice("Category added.");
        }}
      />
      {entries.length === 0 ? <p>Add a category before adding skills.</p> : null}
      <SortableList
        label="Skill categories"
        items={items}
        itemLabel={(entry) => entry.category.name}
        onReorder={onReorder}
        renderItem={(group) => (
          <CategorySection
            group={group}
            categories={categories}
            iconMedia={iconMedia}
            publicBaseUrl={publicBaseUrl}
            onNotice={setNotice}
          />
        )}
      />
    </div>
  );
}
