"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { useTrackUnsaved } from "@/components/admin/unsaved-changes";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import type { SkillGroup } from "@/features/skills/schema";
import type { FieldErrors } from "@/lib/action-result";
import { updateProject } from "../actions";
import { formDataToProjectInput } from "../form-data";
import type { ProjectEdit, ProjectInput } from "../schema";
import {
  BodyFields,
  DemoVideoField,
  IdentityFields,
  LinkFields,
  ThumbnailField,
} from "./project-fields";
import { ScreenshotEditor } from "./screenshot-editor";
import { SkillMultiselect } from "./skill-multiselect";

type ProjectFormProps = {
  edit: ProjectEdit;
  groups: readonly SkillGroup[];
  publicBaseUrl: string;
};

type ProjectSubmission = ProjectInput & { id: string };

const NO_ERRORS: FieldErrors = {};

const FIELD_LABELS = {
  title: "Title",
  slug: "Slug",
  tagline: "Tagline",
  githubRepo: "GitHub repository",
  liveUrl: "Live site",
  demoVideoUrl: "Demo video link",
  demoVideoMediaId: "Demo video file",
  thumbnailMediaId: "Thumbnail",
  skillIds: "Tech stack",
  screenshots: "Screenshots",
  body: "Write-up",
};

const saveProject = (input: ProjectSubmission) => updateProject(input);

function labelsFor(errors: FieldErrors): Record<string, string> {
  const rowLabels = Object.keys(errors).flatMap((key) => {
    const match = /^screenshots\.(\d+)\.(mediaId|caption)$/.exec(key);
    if (!match) return [];
    const kind = match[2] === "caption" ? "caption" : "image";
    return [[key, `Screenshot ${Number(match[1]) + 1} ${kind}`] as const];
  });
  return { ...FIELD_LABELS, ...Object.fromEntries(rowLabels) };
}

export function ProjectForm({ edit, groups, publicBaseUrl }: ProjectFormProps) {
  const { project, thumbnail, demoVideo, skillIds, screenshots } = edit;
  const action = useActionSubmit(saveProject);
  const { state, pending, submit, saved } = action;
  const markEdited = useTrackUnsaved(action);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? NO_ERRORS;

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit({ ...formDataToProjectInput(new FormData(event.currentTarget)), id: project.id });
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex max-w-3xl flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={labelsFor(errors)} />
      <IdentityFields project={project} errors={errors} />
      <ThumbnailField
        thumbnail={thumbnail}
        title={project.title}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <LinkFields project={project} errors={errors} />
      <DemoVideoField
        demoVideo={demoVideo}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <SkillMultiselect groups={groups} selectedIds={skillIds} errors={errors.skillIds} />
      <ScreenshotEditor
        initial={screenshots}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <BodyFields project={project} errors={errors} />
      <p role="status">{saved ? "Project saved." : ""}</p>
      <FormActions submitLabel="Save project" pending={pending} />
    </form>
  );
}
