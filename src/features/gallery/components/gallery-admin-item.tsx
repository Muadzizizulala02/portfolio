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
import { MAX_CAPTION_LENGTH } from "../schema";
import type { GalleryView } from "../view";
import { GalleryThumbnail } from "./gallery-thumbnail";

type EditFormProps = { item: GalleryView; onSaved: () => void; onCancel: () => void };

function EditForm({ item, onSaved, onCancel }: EditFormProps) {
  const { state, pending, submit, saved, markEdited } = useActionSubmit(editGalleryItem);
  useOnSaved(saved, onSaved);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    submit({ id: item.id, caption: formText(data, "caption"), date: formText(data, "date") });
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
        labels={{ caption: "Caption", date: "Date" }}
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
      <FormActions submitLabel="Save" pending={pending} onCancel={onCancel} />
    </form>
  );
}

type GalleryAdminItemProps = { item: GalleryView; onNotice: (message: string) => void };

export function GalleryAdminItem({ item, onNotice }: GalleryAdminItemProps) {
  const [editing, setEditing] = useState(false);
  const { run, error, pending } = useRunAction();

  return (
    <article aria-label={item.alt} className="flex flex-col gap-2 rounded border p-3">
      <GalleryThumbnail
        image={item.thumbnail}
        alt={item.alt}
        sizes="240px"
        className="aspect-square w-full rounded"
      />
      {editing ? (
        <EditForm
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
