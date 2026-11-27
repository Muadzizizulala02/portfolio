"use client";

import { useState } from "react";
import { RowActions } from "@/components/admin/row-actions";
import { useRunAction } from "@/components/admin/use-run-action";
import type { Media } from "@/features/media/schema";
import { deleteExperience } from "../actions";
import type { Experience } from "../schema";
import { ExperienceForm } from "./experience-form";

type ExperienceRowProps = {
  experience: Experience;
  logo: Media | null;
  publicBaseUrl: string;
  onNotice: (message: string) => void;
};

export function ExperienceRow({ experience, logo, publicBaseUrl, onNotice }: ExperienceRowProps) {
  const [editing, setEditing] = useState(false);
  const { run, error, pending } = useRunAction();
  const label = `${experience.role} at ${experience.company}`;

  if (editing) {
    return (
      <ExperienceForm
        experience={experience}
        logo={logo}
        publicBaseUrl={publicBaseUrl}
        onCancel={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          onNotice(`Saved ${label}.`);
        }}
      />
    );
  }

  return (
    <article aria-label={label} className="flex flex-col gap-1 rounded border p-4">
      <h3 className="font-bold">{label}</h3>
      <p className="text-sm">
        {experience.startDate} to {experience.endDate ?? "present"}
      </p>
      <RowActions
        subject={label}
        pending={pending}
        error={error}
        onEdit={() => setEditing(true)}
        onDelete={() =>
          run(
            () => deleteExperience(experience.id),
            () => onNotice(`Deleted ${label}.`),
          )
        }
      />
    </article>
  );
}
