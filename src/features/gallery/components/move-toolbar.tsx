"use client";

import { useId, useState } from "react";
import { useRunAction } from "@/components/admin/use-run-action";
import { moveGalleryItems } from "../actions";
import type { Album } from "../album-schema";
import { AlbumSelect, NO_ALBUM_LABEL } from "./album-select";

type MoveToolbarProps = {
  ids: readonly string[];
  albums: readonly Album[];
  onMoved: (message: string) => void;
};

export function MoveToolbar({ ids, albums, onMoved }: MoveToolbarProps) {
  const selectId = useId();
  const [chosen, setChosen] = useState("");
  const { run, error, pending } = useRunAction();
  const target = albums.find((album) => album.id === chosen);

  function move(): void {
    let moved = 0;
    run(
      async () => {
        const result = await moveGalleryItems({ ids, albumId: target?.id ?? null });
        if (result.success) moved = result.data.moved;
        return result;
      },
      () => {
        const noun = moved === 1 ? "item" : "items";
        onMoved(`Moved ${moved} ${noun} to ${target?.name ?? NO_ALBUM_LABEL}.`);
      },
    );
  }

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded border bg-bg p-3">
      <p>{ids.length} selected</p>
      <label htmlFor={selectId}>Move to</label>
      <AlbumSelect
        id={selectId}
        albums={albums}
        value={target?.id ?? ""}
        onChange={(event) => setChosen(event.target.value)}
      />
      <button type="button" disabled={pending} onClick={move} className="rounded border px-4 py-2">
        Move
      </button>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
