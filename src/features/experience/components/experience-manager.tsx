"use client";

import { useState } from "react";
import type { Media } from "@/features/media/schema";
import type { Experience } from "../schema";
import { ExperienceForm } from "./experience-form";
import { ExperienceRow } from "./experience-row";

type ExperienceManagerProps = {
  experiences: readonly Experience[];
  logos: Readonly<Record<string, Media>>;
  publicBaseUrl: string;
};

export function ExperienceManager({ experiences, logos, publicBaseUrl }: ExperienceManagerProps) {
  const [notice, setNotice] = useState("");
  const [newFormKey, setNewFormKey] = useState(0);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <p role="status">{notice}</p>
      <section aria-labelledby="add-experience-heading" className="flex flex-col gap-3">
        <h2 id="add-experience-heading" className="text-xl font-bold">
          Add experience
        </h2>
        <ExperienceForm
          key={newFormKey}
          logo={null}
          publicBaseUrl={publicBaseUrl}
          onSaved={() => {
            setNewFormKey((key) => key + 1);
            setNotice("Experience added.");
          }}
        />
      </section>
      <section aria-labelledby="entries-heading" className="flex flex-col gap-3">
        <h2 id="entries-heading" className="text-xl font-bold">
          Entries
        </h2>
        {experiences.length === 0 ? <p>No experience yet</p> : null}
        {experiences.map((experience) => (
          <ExperienceRow
            key={experience.id}
            experience={experience}
            logo={experience.logoMediaId ? (logos[experience.logoMediaId] ?? null) : null}
            publicBaseUrl={publicBaseUrl}
            onNotice={setNotice}
          />
        ))}
      </section>
    </div>
  );
}
