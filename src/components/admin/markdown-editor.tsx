"use client";

import { useEffect, useState } from "react";
import { MarkdownBody } from "@/components/markdown-body";
import { previewMarkdown } from "./preview-markdown";

const PREVIEW_DEBOUNCE_MS = 300;
const EMPTY_TEXT = "Nothing to preview";
const FAILED_TEXT = "Preview unavailable";

type MarkdownEditorProps = {
  name: string;
  defaultValue?: string;
  id?: string;
  maxLength?: number;
  rows?: number;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

type Preview = { kind: "html"; html: string } | { kind: "message"; text: string };

const EMPTY_PREVIEW: Preview = { kind: "message", text: EMPTY_TEXT };

export function MarkdownEditor({
  name,
  defaultValue = "",
  id,
  maxLength,
  rows = 8,
  ...aria
}: MarkdownEditorProps) {
  const [text, setText] = useState(defaultValue);
  const [rendered, setRendered] = useState<Preview>(EMPTY_PREVIEW);
  const hasText = text.trim() !== "";

  useEffect(() => {
    if (!hasText) return;
    let current = true;
    const timer = setTimeout(() => {
      previewMarkdown(text).then(
        (html) => current && setRendered({ kind: "html", html }),
        () => current && setRendered({ kind: "message", text: FAILED_TEXT }),
      );
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, hasText]);

  const preview = hasText ? rendered : EMPTY_PREVIEW;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <textarea
        id={id}
        name={name}
        value={text}
        rows={rows}
        maxLength={maxLength}
        onChange={(event) => setText(event.target.value)}
        className="w-full rounded border p-2 font-mono"
        {...aria}
      />
      <section aria-label="Markdown preview" className="rounded border p-2">
        {preview.kind === "html" ? (
          <MarkdownBody html={preview.html} className="prose" />
        ) : (
          preview.text
        )}
      </section>
    </div>
  );
}
