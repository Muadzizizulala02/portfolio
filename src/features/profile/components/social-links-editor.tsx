"use client";

import { useRef, useState, type FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { FormField } from "@/components/admin/form-field";
import { SortableList } from "@/components/admin/sortable-list";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import type { IconSummary } from "@/lib/icons";
import { updateSocialLinks } from "../actions";
import { MAX_SOCIAL_LINKS, type SocialLink, type SocialLinkInput } from "../schema";
import { IconPicker } from "./icon-picker";

type Row = { id: string; platform: string; label: string; url: string };
type RowPatch = Partial<Omit<Row, "id">>;

const inputClass = "rounded border p-2";

function rowName(row: Row, index: number): string {
  return row.label || `link ${index + 1}`;
}

function errorLabels(rows: readonly Row[]): Record<string, string> {
  const labels: Record<string, string> = { links: "Links" };
  rows.forEach((_row, index) => {
    labels[`links.${index}.platform`] = `Link ${index + 1} platform`;
    labels[`links.${index}.label`] = `Link ${index + 1} label`;
    labels[`links.${index}.url`] = `Link ${index + 1} URL`;
  });
  return labels;
}

type LinkRowProps = {
  row: Row;
  index: number;
  errors: Readonly<Record<string, string[]>>;
  onPatch: (patch: RowPatch) => void;
  onRemove: () => void;
};

function LinkRow({ row, index, errors, onPatch, onRemove }: LinkRowProps) {
  const at = (field: string) => errors[`links.${index}.${field}`];

  function pick(slug: string, icon: IconSummary): void {
    onPatch({ platform: slug, label: row.label || icon.title });
  }

  return (
    <div className="flex flex-col gap-2 rounded border p-3">
      <IconPicker name={`links.${index}.platform`} value={row.platform} onChange={pick} />
      {at("platform")?.map((message) => (
        <p key={message} className="text-sm text-red-700">
          {message}
        </p>
      ))}
      <FormField name={`links.${index}.label`} label="Label" errors={at("label")}>
        {(control) => (
          <input
            {...control}
            value={row.label}
            maxLength={50}
            className={inputClass}
            onChange={(event) => onPatch({ label: event.target.value })}
          />
        )}
      </FormField>
      <FormField name={`links.${index}.url`} label="URL" errors={at("url")}>
        {(control) => (
          <input
            {...control}
            type="url"
            value={row.url}
            className={inputClass}
            onChange={(event) => onPatch({ url: event.target.value })}
          />
        )}
      </FormField>
      <button
        type="button"
        className="self-start rounded border px-2 py-1"
        aria-label={`Remove ${rowName(row, index)}`}
        onClick={onRemove}
      >
        Remove
      </button>
    </div>
  );
}

export function SocialLinksEditor({ initialLinks }: { initialLinks: readonly SocialLink[] }) {
  const { state, pending, submit } = useActionSubmit<SocialLinkInput[], SocialLink[]>(
    updateSocialLinks,
  );
  const [rows, setRows] = useState<Row[]>(() =>
    initialLinks.map(({ id, platform, label, url }) => ({ id, platform, label, url })),
  );
  const nextKey = useRef(0);
  const failure = state && !state.success ? state : null;
  const errors = failure?.fieldErrors ?? {};

  function patchRow(id: string, patch: RowPatch): void {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addRow(): void {
    nextKey.current += 1;
    const row: Row = { id: `new-${nextKey.current}`, platform: "", label: "", url: "" };
    setRows((current) => [...current, row]);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit(rows.map(({ platform, label, url }) => ({ platform, label, url })));
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-3xl flex-col gap-4" noValidate>
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={errorLabels(rows)} />
      {rows.length === 0 ? <p>No links yet</p> : null}
      <SortableList
        label="Social links"
        items={rows}
        itemLabel={rowName}
        onReorder={setRows}
        renderItem={(row, index) => (
          <LinkRow
            row={row}
            index={index}
            errors={errors}
            onPatch={(patch) => patchRow(row.id, patch)}
            onRemove={() => setRows((current) => current.filter((item) => item.id !== row.id))}
          />
        )}
      />
      <div className="flex gap-3">
        <button
          type="button"
          className="rounded border px-4 py-2"
          disabled={rows.length >= MAX_SOCIAL_LINKS}
          onClick={addRow}
        >
          Add link
        </button>
        <button type="submit" disabled={pending} className="rounded border px-4 py-2">
          Save links
        </button>
      </div>
      <p role="status">{state?.success ? "Links saved." : ""}</p>
    </form>
  );
}
