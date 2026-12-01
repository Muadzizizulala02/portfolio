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
import { editGalleryItem, removeGalleryItem } from "../actions";
import type { Album } from "../album-schema";
import { MAX_CAPTION_LENGTH } from "../schema";
import type { GalleryView } from "../view";
import { AlbumSelect } from "./album-select";
import { GalleryThumbnail } from "./gallery-thumbnail";

type EditFormProps = {
  item: GalleryView;
  albums: readonly Album[];
  onSaved: () => void;
  onCancel: () => void;
};

function EditForm({ item, albums, onSaved, onCancel }: EditFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(editGalleryItem);
  useOnSaved(saved, onSaved);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    submit({
      id: item.id,
      caption: formText(data, "caption"),
      date: formText(data, "date"),
      albumId: formText(data, "albumId"),
    });
  }

  return (
    <form
      aria-label={`Edit ${item.alt}`}
      onSubmit={handleSubmit}
      onChange={markEdited}
      className="flex flex-col gap-3"
      noValidate
    >
      <ErrorSummary
        error={failure?.error}
        fieldErrors={errors}
        labels={{ caption: "Caption", date: "Date", albumId: "Album" }}
      />
      <FormField name="caption" label="Caption" errors={errors.caption}>
        {(control) => (
          <input
            {...control}
            defaultValue={item.caption}
            maxLength={MAX_CAPTION_LENGTH}
            className="rounded border p-2"
          />
        )}
      </FormField>
      <FormField name="date" label="Date" errors={errors.date}>
        {(control) => (
          <input {...control} type="date" defaultValue={item.date} className="rounded border p-2" />
        )}
      </FormField>
      <FormField name="albumId" label="Album" errors={errors.albumId}>
        {(control) => (
          <AlbumSelect {...control} albums={albums} defaultValue={item.albumId ?? ""} />
        )}
      </FormField>
      <FormActions submitLabel="Save" pending={pending} onCancel={onCancel} />
    </form>
  );
}

type GalleryAdminItemProps = {
  item: GalleryView;
  albums: readonly Album[];
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  onNotice: (message: string) => void;
};

export function GalleryAdminItem(props: GalleryAdminItemProps) {
  const { item, albums, selected, onSelectedChange, onNotice } = props;
  const album = albums.find((candidate) => candidate.id === item.albumId);
  const [editing, setEditing] = useState(false);
  const { run, error, pending } = useRunAction();

  return (
    <article aria-label={item.alt} className="flex flex-col gap-2 rounded border p-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          aria-label={`Select ${item.alt}`}
          checked={selected}
          onChange={(event) => onSelectedChange(event.target.checked)}
        />
        <span aria-hidden="true">Select</span>
      </label>
      <GalleryThumbnail
        image={item.thumbnail}
        alt={item.alt}
        sizes="240px"
        className="aspect-square w-full rounded"
      />
      {editing ? (
        <EditForm
          albums={albums}
          item={item}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onNotice("Saved.");
          }}
        />
      ) : (
        <>
          {item.caption ? <p>{item.caption}</p> : null}
          {album ? <p className="text-sm">{album.name}</p> : null}
          <p className="text-sm text-muted">
            {item.content.type === "photo" ? "Photo" : "Video"} · {item.date}
          </p>
          <RowActions
            subject={item.alt}
            pending={pending}
            error={error}
            onEdit={() => setEditing(true)}
            onDelete={() =>
              run(
                () => removeGalleryItem(item.id),
                () => onNotice(`Deleted ${item.alt}.`),
              )
            }
          />
        </>
      )}
    </article>
  );
}
