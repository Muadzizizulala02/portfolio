"use client";

import { FormField } from "@/components/admin/form-field";
import { IconPicker } from "@/components/admin/icon-picker";
import type { IconSummary } from "@/lib/icons";
import { searchIconsAction } from "@/components/admin/search-icons";
import { rowName, type Row, type RowPatch } from "../social-link-rows";

type LinkRowProps = {
  row: Row;
  index: number;
  errors: Readonly<Record<string, string[]>>;
  onPatch: (patch: RowPatch) => void;
  onRemove: () => void;
};

const inputClass = "rounded border p-2";

type RowFieldsProps = {
  row: Row;
  errorsAt: (field: string) => string[] | undefined;
  onPatch: (patch: RowPatch) => void;
};

function LabelAndUrlFields({ row, errorsAt, onPatch }: RowFieldsProps) {
  return (
    <>
      <FormField name={`label-${row.id}`} label="Label" errors={errorsAt("label")}>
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
      <FormField name={`url-${row.id}`} label="URL" errors={errorsAt("url")}>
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
    </>
  );
}

export function LinkRow({ row, index, errors, onPatch, onRemove }: LinkRowProps) {
  const errorsAt = (field: string) => errors[`links.${index}.${field}`];

  function pick(slug: string, icon: IconSummary): void {
    onPatch({ platform: slug, label: row.label || icon.title });
  }

  return (
    <div className="flex flex-col gap-2 rounded border p-3">
      <IconPicker
        name={`platform-${row.id}`}
        value={row.platform}
        onChange={pick}
        search={searchIconsAction}
      />
      {errorsAt("platform")?.map((message) => (
        <p key={message} className="text-sm text-red-700">
          {message}
        </p>
      ))}
      <LabelAndUrlFields row={row} errorsAt={errorsAt} onPatch={onPatch} />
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
