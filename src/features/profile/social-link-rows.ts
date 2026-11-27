import { useCallback, useRef, useState } from "react";
import type { FieldErrors } from "@/lib/action-result";
import type { SocialLink, SocialLinkInput } from "./schema";

export type Row = { id: string; platform: string; label: string; url: string };
export type RowPatch = Partial<Omit<Row, "id">>;

const ROW_ERROR_KEY = /^links\.(\d+)\.(.+)$/;

export function toSocialLinkInputs(rows: readonly Row[]): SocialLinkInput[] {
  return rows.map(({ platform, label, url }) => ({ platform, label, url }));
}

export function rowName(row: Row, index: number): string {
  return row.label || `link ${index + 1}`;
}

export function errorLabels(rows: readonly Row[]): Record<string, string> {
  const labels: Record<string, string> = { links: "Links" };
  rows.forEach((_row, index) => {
    labels[`links.${index}.platform`] = `Link ${index + 1} platform`;
    labels[`links.${index}.label`] = `Link ${index + 1} label`;
    labels[`links.${index}.url`] = `Link ${index + 1} URL`;
  });
  return labels;
}

// The server keys errors by the row's index at submit time. Rows can be moved or removed
// afterwards, so each error is re-keyed to where its row sits now (or dropped with its row).
export function remapRowErrors(
  errors: FieldErrors,
  submittedRows: readonly Pick<Row, "id">[],
  currentRows: readonly Pick<Row, "id">[],
): FieldErrors {
  const remapped: FieldErrors = {};
  for (const [key, messages] of Object.entries(errors)) {
    const match = ROW_ERROR_KEY.exec(key);
    if (!match) {
      remapped[key] = messages;
      continue;
    }
    const id = submittedRows[Number(match[1])]?.id;
    const index = currentRows.findIndex((row) => row.id === id);
    if (index >= 0) remapped[`links.${index}.${match[2]}`] = messages;
  }
  return remapped;
}

export function useLinkRows(initialLinks: readonly SocialLink[], onEdit: () => void) {
  const [rows, setRows] = useState<Row[]>(() =>
    initialLinks.map(({ id, platform, label, url }) => ({ id, platform, label, url })),
  );
  const nextKey = useRef(0);

  const update = useCallback(
    (change: (current: Row[]) => Row[]) => {
      setRows(change);
      onEdit();
    },
    [onEdit],
  );

  const patch = (id: string, changes: RowPatch) =>
    update((current) => current.map((row) => (row.id === id ? { ...row, ...changes } : row)));
  const remove = (id: string) => update((current) => current.filter((row) => row.id !== id));
  const add = () => {
    nextKey.current += 1;
    const row: Row = { id: `new-${nextKey.current}`, platform: "", label: "", url: "" };
    update((current) => [...current, row]);
  };
  const replace = (next: Row[]) => update(() => next);

  return { rows, patch, remove, add, replace };
}
