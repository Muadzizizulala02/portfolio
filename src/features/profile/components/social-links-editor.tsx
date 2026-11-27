"use client";

import type { FormEvent } from "react";
import { ErrorSummary } from "@/components/admin/error-summary";
import { SortableList } from "@/components/admin/sortable-list";
import { useActionSubmit } from "@/components/admin/use-action-submit";
import { updateSocialLinks } from "../actions";
import { MAX_SOCIAL_LINKS, type SocialLink } from "../schema";
import {
  errorLabels,
  remapRowErrors,
  rowName,
  toSocialLinkInputs,
  useLinkRows,
  type Row,
} from "../social-link-rows";
import { LinkRow } from "./link-row";

const saveRows = (rows: readonly Row[]) => updateSocialLinks(toSocialLinkInputs(rows));

type LinkActionsProps = { canAdd: boolean; pending: boolean; onAdd: () => void };

function LinkActions({ canAdd, pending, onAdd }: LinkActionsProps) {
  return (
    <div className="flex gap-3">
      <button type="button" className="rounded border px-4 py-2" disabled={!canAdd} onClick={onAdd}>
        Add link
      </button>
      <button type="submit" disabled={pending} className="rounded border px-4 py-2">
        Save links
      </button>
    </div>
  );
}

export function SocialLinksEditor({ initialLinks }: { initialLinks: readonly SocialLink[] }) {
  const { state, submitted, pending, submit, saved, markEdited } = useActionSubmit<
    readonly Row[],
    SocialLink[]
  >(saveRows);
  const { rows, patch, remove, add, replace } = useLinkRows(initialLinks, markEdited);
  const failure = state && !state.success ? state : null;
  const errors = remapRowErrors(failure?.fieldErrors ?? {}, submitted ?? [], rows);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit(rows);
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-3xl flex-col gap-4" noValidate>
      <ErrorSummary error={failure?.error} fieldErrors={errors} labels={errorLabels(rows)} />
      {rows.length === 0 ? <p>No links yet</p> : null}
      <SortableList
        label="Social links"
        items={rows}
        itemLabel={rowName}
        onReorder={replace}
        renderItem={(row, index) => (
          <LinkRow
            row={row}
            index={index}
            errors={errors}
            onPatch={(changes) => patch(row.id, changes)}
            onRemove={() => remove(row.id)}
          />
        )}
      />
      <LinkActions canAdd={rows.length < MAX_SOCIAL_LINKS} pending={pending} onAdd={add} />
      <p role="status">{saved ? "Links saved." : ""}</p>
    </form>
  );
}
