"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useRunAction } from "@/components/admin/use-run-action";
import { deleteProject, setProjectStatus } from "../actions";
import type { PublishStatus } from "../schema";

type ProjectStatusActionsProps = { id: string; title: string; status: PublishStatus };

const buttonClass = "rounded border px-4 py-2";

type DeleteControlsProps = { pending: boolean; onDelete: () => void };

function DeleteControls({ pending, onDelete }: DeleteControlsProps) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" className={buttonClass} onClick={() => setConfirming(true)}>
        Delete project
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
        Keep project
      </button>
    </>
  );
}

export function ProjectStatusActions({ id, title, status }: ProjectStatusActionsProps) {
  const router = useRouter();
  const { run, error, pending } = useRunAction();
  const [notice, setNotice] = useState("");
  const publishing = status === "draft";

  function toggleStatus(): void {
    const next: PublishStatus = publishing ? "published" : "draft";
    run(
      () => setProjectStatus(id, next),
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
        <button type="button" className={buttonClass} disabled={pending} onClick={toggleStatus}>
          {publishing ? "Publish" : "Unpublish"}
        </button>
        <DeleteControls
          pending={pending}
          onDelete={() =>
            run(
              () => deleteProject(id),
              () => router.push("/admin/projects"),
            )
          }
        />
      </div>
      <p role="status">{notice}</p>
      {error ? (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      ) : null}
    </section>
  );
}
