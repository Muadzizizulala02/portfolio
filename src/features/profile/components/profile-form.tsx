"use client";

import { useState, type FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormField } from "@/components/admin/form-field";
import { MarkdownEditor } from "@/components/admin/markdown-editor";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import type { Media } from "@/features/media/schema";
import { updateProfile } from "../actions";
import { formDataToProfileInput } from "../form-data";
import type { Profile, ProfileFormValues, ProfileInput } from "../schema";
import { MediaField } from "./media-field";

type ProfileFormProps = {
  initial: ProfileFormValues;
  avatar: Media | null;
  resume: Media | null;
  publicBaseUrl: string;
};

const FIELD_LABELS = {
  name: "Name",
  headline: "Headline",
  bio: "Bio",
  currentFocus: "Current focus",
  contactEmail: "Contact email",
  avatarMediaId: "Avatar",
  resumeMediaId: "Résumé",
} as const;

const inputClass = "rounded border p-2";

export function ProfileForm({ initial, avatar, resume, publicBaseUrl }: ProfileFormProps) {
  const { state, pending, submit } = useActionSubmit<ProfileInput, Profile>(updateProfile);
  const [avatarMedia, setAvatarMedia] = useState(avatar);
  const [resumeMedia, setResumeMedia] = useState(resume);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit(formDataToProfileInput(new FormData(event.currentTarget)));
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-3xl flex-col gap-4" noValidate>
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <FormField name="name" label={FIELD_LABELS.name} errors={errors.name}>
        {(control) => (
          <input {...control} defaultValue={initial.name} maxLength={100} required className={inputClass} />
        )}
      </FormField>
      <FormField name="headline" label={FIELD_LABELS.headline} errors={errors.headline}>
        {(control) => (
          <input {...control} defaultValue={initial.headline} maxLength={160} required className={inputClass} />
        )}
      </FormField>
      <FormField name="bio" label={FIELD_LABELS.bio} errors={errors.bio} hint="Markdown supported">
        {(control) => <MarkdownEditor {...control} defaultValue={initial.bio} maxLength={10_000} />}
      </FormField>
      <FormField name="currentFocus" label={FIELD_LABELS.currentFocus} errors={errors.currentFocus}>
        {(control) => (
          <MarkdownEditor {...control} defaultValue={initial.currentFocus} maxLength={2_000} rows={4} />
        )}
      </FormField>
      <FormField name="contactEmail" label={FIELD_LABELS.contactEmail} errors={errors.contactEmail}>
        {(control) => (
          <input
            {...control}
            type="email"
            defaultValue={initial.contactEmail}
            required
            className={inputClass}
          />
        )}
      </FormField>
      <MediaField
        name="avatarMediaId"
        kind="image"
        noun="avatar"
        media={avatarMedia}
        onChange={setAvatarMedia}
        publicBaseUrl={publicBaseUrl}
        errors={errors.avatarMediaId}
        alt={`${initial.name || "Owner"} avatar`}
      />
      <MediaField
        name="resumeMediaId"
        kind="file"
        noun="résumé"
        media={resumeMedia}
        onChange={setResumeMedia}
        publicBaseUrl={publicBaseUrl}
        errors={errors.resumeMediaId}
      />
      <p role="status">{state?.success ? "Profile saved." : ""}</p>
      <button type="submit" disabled={pending} className="self-start rounded border px-4 py-2">
        Save profile
      </button>
    </form>
  );
}
