"use client";

import { useEffect, useId, useState } from "react";
import type { IconSummary } from "@/lib/icons";
import { searchIconsAction } from "../actions";

const SEARCH_DEBOUNCE_MS = 300;
const UNAVAILABLE_TEXT = "Icon search is unavailable";

type IconPickerProps = {
  name: string;
  value: string;
  onChange: (slug: string, icon: IconSummary) => void;
  label?: string;
};

type SearchState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "done"; icons: IconSummary[] }
  | { phase: "error"; message: string };

function resultText(state: SearchState): string {
  if (state.phase === "loading") return "Searching…";
  if (state.phase !== "done") return "";
  const count = state.icons.length;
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

export function IconPicker({ name, value, onChange, label = "Search icons" }: IconPickerProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<IconSummary>();
  const [search, setSearch] = useState<SearchState>({ phase: "idle" });
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;
    let current = true;
    const timer = setTimeout(() => {
      setSearch({ phase: "loading" });
      searchIconsAction(trimmed).then(
        (result) => {
          if (!current) return;
          setSearch(
            result.success
              ? { phase: "done", icons: result.data }
              : { phase: "error", message: result.error },
          );
        },
        () => current && setSearch({ phase: "error", message: UNAVAILABLE_TEXT }),
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trimmed]);

  function choose(icon: IconSummary): void {
    setSelected(icon);
    onChange(icon.slug, icon);
  }

  const visible: SearchState = trimmed ? search : { phase: "idle" };
  const chosen = selected?.slug === value ? selected : undefined;

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={value} />
      <p className="flex items-center gap-2">
        {chosen ? <Swatch hex={chosen.hex} /> : null}
        <span data-selected>{chosen?.title ?? (value || "No platform chosen")}</span>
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
      <p role="status">{resultText(visible)}</p>
      {visible.phase === "error" ? <p role="alert">{visible.message}</p> : null}
      {visible.phase === "done" && visible.icons.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {visible.icons.map((icon) => (
            <li key={icon.slug}>
              <button
                type="button"
                aria-pressed={icon.slug === value}
                onClick={() => choose(icon)}
                className="flex items-center gap-2 rounded border px-2 py-1 aria-pressed:font-bold"
              >
                <Swatch hex={icon.hex} />
                {icon.title}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
