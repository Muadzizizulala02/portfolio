"use client";

import { useId, useState } from "react";
import type { ActionResult } from "@/lib/action-result";
import type { IconSummary } from "@/lib/icons";
import { useDebouncedSearch, type SearchState } from "./use-debounced-search";

type IconPickerProps = {
  name: string;
  value: string;
  onChange: (slug: string, icon: IconSummary) => void;
  search: (query: string) => Promise<ActionResult<IconSummary[]>>;
  label?: string;
  emptyText?: string;
};

function statusText(state: SearchState<IconSummary>): string {
  if (state.phase === "loading") return "Searching…";
  if (state.phase !== "done") return "";
  const count = state.items.length;
  if (count === 0) return "No icons found";
  return `${count} ${count === 1 ? "icon" : "icons"} found`;
}

function Swatch({ hex }: { hex: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3 rounded-full border"
      style={{ backgroundColor: `#${hex}` }}
    />
  );
}

type IconResultsProps = {
  icons: readonly IconSummary[];
  value: string;
  onChoose: (icon: IconSummary) => void;
};

function IconResults({ icons, value, onChoose }: IconResultsProps) {
  return (
    <ul className="flex flex-wrap gap-2">
      {icons.map((icon) => (
        <li key={icon.slug}>
          <button
            type="button"
            aria-pressed={icon.slug === value}
            onClick={() => onChoose(icon)}
            className="flex items-center gap-2 rounded border px-2 py-1 aria-pressed:font-bold"
          >
            <Swatch hex={icon.hex} />
            {icon.title}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function IconPicker({
  name,
  value,
  onChange,
  search,
  label = "Search icons",
  emptyText = "No platform chosen",
}: IconPickerProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<IconSummary>();
  const state = useDebouncedSearch(query, search);
  const chosen = selected?.slug === value ? selected : undefined;

  function choose(icon: IconSummary): void {
    setSelected(icon);
    onChange(icon.slug, icon);
  }

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={value} />
      <p className="flex items-center gap-2">
        {chosen ? <Swatch hex={chosen.hex} /> : null}
        <span data-selected>{chosen?.title ?? (value || emptyText)}</span>
      </p>
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        maxLength={50}
        autoComplete="off"
        className="rounded border p-2"
      />
      <p role="status">{statusText(state)}</p>
      {state.phase === "error" ? <p role="alert">{state.message}</p> : null}
      {state.phase === "done" && state.items.length > 0 ? (
        <IconResults icons={state.items} value={value} onChoose={choose} />
      ) : null}
    </div>
  );
}
