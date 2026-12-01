"use client";

import { useState, type FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormActions } from "@/components/admin/form-actions";
import { FormField } from "@/components/admin/form-field";
import { RowActions } from "@/components/admin/row-actions";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { useOnSaved } from "@/components/admin/use-on-saved";
import { useRunAction } from "@/components/admin/use-run-action";
import { formText } from "@/lib/form-text";
import { createAlbum, deleteAlbum, renameAlbum } from "../album-actions";
import { MAX_ALBUM_NAME_LENGTH, type Album } from "../album-schema";

type AlbumFormProps = {
  album?: Album;
  onSaved: (name: string) => void;
  onCancel?: () => void;
};

const saveAlbum = (input: { id?: string; name: string }) =>
  input.id ? renameAlbum(input) : createAlbum(input);

export function AlbumForm({ album, onSaved, onCancel }: AlbumFormProps) {
  const { state, submitted, pending, submit, saved, markEdited } = useActionSubmit(saveAlbum);
  useOnSaved(saved, () => onSaved(submitted?.name.trim() ?? ""));
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit({ id: album?.id, name: formText(new FormData(event.currentTarget), "name") });
  }

  return (
    <form onSubmit={handleSubmit} onChange={markEdited} className="flex flex-col gap-3" noValidate>
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={{ name: "Name" }} />
      <FormField name="name" label={album ? "Album name" : "New album name"} errors={errors.name}>
        {(control) => (
          <input
            {...control}
            defaultValue={album?.name ?? ""}
            maxLength={MAX_ALBUM_NAME_LENGTH}
            required
            className="rounded border p-2"
          />
        )}
      </FormField>
      <FormActions
        submitLabel={album ? "Save" : "Add album"}
        pending={pending}
        onCancel={onCancel}
      />
    </form>
  );
}

type AlbumRowProps = { album: Album; onNotice: (message: string) => void };

export function AlbumRow({ album, onNotice }: AlbumRowProps) {
  const [editing, setEditing] = useState(false);
  const { run, error, pending } = useRunAction();
  const { id, name } = album;

  if (editing) {
    return (
      <AlbumForm
        album={album}
        onCancel={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false);
          onNotice(`Saved ${saved}.`);
        }}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="font-medium">{name}</span>
      <RowActions
        subject={name}
        pending={pending}
        error={error}
        onEdit={() => setEditing(true)}
        onDelete={() =>
          run(
            () => deleteAlbum(id),
            () => onNotice(`Deleted ${name}.`),
          )
        }
      />
    </div>
  );
}
