"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { ActionResult } from "@/lib/action-result";
import { useUnsavedChanges } from "./unsaved-changes";
import { useRunAction } from "./use-run-action";

type PublishStatus = "draft" | "published";

type PublishingControlsProps = {
  id: string;
  title: string;
  status: PublishStatus;
  noun: string;
  listHref: string;
  setStatus: (id: string, status: PublishStatus) => Promise<ActionResult<unknown>>;
  remove: (id: string) => Promise<ActionResult<unknown>>;
};

const buttonClass = "rounded border px-4 py-2";

const UNSAVED_NOTE = "Save your changes before publishing.";

type DeleteControlsProps = { noun: string; pending: boolean; onDelete: () => void };

function DeleteControls({ noun, pending, onDelete }: DeleteControlsProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" className={buttonClass} onClick={() => setConfirming(true)}>
        Delete {noun}
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        className={`${buttonClass} border-red-700 text-red-700`}
        disabled={pending}
        onClick={onDelete}
      >
        Confirm delete
      </button>
      <button type="button" className={buttonClass} onClick={() => setConfirming(false)}>
        Keep {noun}
      </button>
    </>
  );
}

type StatusToggleProps = { publishing: boolean; pending: boolean; onToggle: () => void };

// aria-disabled instead of disabled so keyboard focus stays on the button.
function StatusToggle({ publishing, pending, onToggle }: StatusToggleProps) {
  const { dirty } = useUnsavedChanges();
  const noteId = useId();

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className={`${buttonClass} aria-disabled:opacity-50`}
        disabled={pending}
        aria-disabled={dirty || undefined}
        aria-describedby={dirty ? noteId : undefined}
        onClick={() => {
          if (!dirty) onToggle();
        }}
      >
        {publishing ? "Publish" : "Unpublish"}
      </button>
      {dirty ? (
        <p id={noteId} className="text-sm">
          {UNSAVED_NOTE}
        </p>
      ) : null}
    </div>
  );
}

function Feedback({ notice, error }: { notice: string; error: string | null }) {
  return (
    <>
      <p role="status">{notice}</p>
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function PublishingControls({
  id,
  title,
  status,
  noun,
  listHref,
  setStatus,
  remove,
}: PublishingControlsProps) {
  const router = useRouter();
  const { run, error, pending } = useRunAction();
  const [notice, setNotice] = useState("");
  const publishing = status === "draft";

  function toggleStatus(): void {
    const next: PublishStatus = publishing ? "published" : "draft";
    run(
      () => setStatus(id, next),
      () => setNotice(publishing ? `${title} is published.` : `${title} is now a draft.`),
    );
  }

  return (
    <section aria-label="Publishing" className="flex max-w-3xl flex-col gap-3 rounded border p-3">
      <p>
        Status: <strong>{publishing ? "Draft" : "Published"}</strong>
        {publishing ? " (hidden from visitors)" : null}
      </p>
      <div className="flex flex-wrap gap-3">
        <StatusToggle publishing={publishing} pending={pending} onToggle={toggleStatus} />
        <DeleteControls
          noun={noun}
          pending={pending}
          onDelete={() =>
            run(
              () => remove(id),
              () => router.push(listHref),
            )
          }
        />
      </div>
      <Feedback notice={notice} error={error} />
    </section>
  );
}
