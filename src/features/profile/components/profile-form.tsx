"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import type { Media } from "@/features/media/schema";
import { updateProfile } from "../actions";
import { formDataToProfileInput } from "../form-data";
import type { Profile, ProfileFormValues, ProfileInput } from "../schema";
import { ProfileMediaFields } from "./profile-media-fields";
import { FIELD_LABELS, ProfileTextFields } from "./profile-text-fields";

type ProfileFormProps = {
  initial: ProfileFormValues;
  avatar: Media | null;
  resume: Media | null;
  publicBaseUrl: string;
};

export function ProfileForm({ initial, avatar, resume, publicBaseUrl }: ProfileFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit<ProfileInput, Profile>(
    updateProfile,
  );
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit(formDataToProfileInput(new FormData(event.currentTarget)));
  }

  return (
    <form
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex max-w-3xl flex-col gap-4"
      noValidate
    >
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={FIELD_LABELS} />
      <ProfileTextFields initial={initial} errors={errors} />
      <ProfileMediaFields
        avatar={avatar}
        resume={resume}
        avatarAlt={`${initial.name || "Owner"} avatar`}
        publicBaseUrl={publicBaseUrl}
        errors={errors}
        onEdit={markEdited}
      />
      <p role="status">{saved ? "Profile saved." : ""}</p>
      <button type="submit" disabled={pending} className="self-start rounded border px-4 py-2">
        Save profile
      </button>
    </form>
  );
}
