"use client";

import { useId, useState } from "react";
import type { Album } from "../album-schema";
import type { GalleryView } from "../view";
import { AlbumManager } from "./album-manager";
import { AlbumSelect } from "./album-select";
import { GalleryAdminItem } from "./gallery-admin-item";
import { GalleryLinkForm } from "./gallery-link-form";
import { GalleryUploader } from "./gallery-uploader";
import { MoveToolbar } from "./move-toolbar";

type AddSectionProps = { albums: readonly Album[]; onNotice: (message: string) => void };

function AddSection({ albums, onNotice }: AddSectionProps) {
  const selectId = useId();
  const [chosen, setChosen] = useState("");
  // A chosen album can be deleted while it is selected.
  const albumId = albums.find((album) => album.id === chosen)?.id ?? null;

  return (
    <section aria-labelledby="add-gallery-heading" className="flex max-w-xl flex-col gap-4">
      <h2 id="add-gallery-heading" className="text-xl font-bold">
        Add to the gallery
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor={selectId} className="font-medium">
          Album
        </label>
        <AlbumSelect
          id={selectId}
          albums={albums}
          value={albumId ?? ""}
          onChange={(event) => setChosen(event.target.value)}
        />
      </div>
      <GalleryUploader albumId={albumId} />
      <GalleryLinkForm albumId={albumId} onSaved={() => onNotice("Video added.")} />
    </section>
  );
}

type EntriesProps = AddSectionProps & { items: readonly GalleryView[] };

function Entries({ items, albums, onNotice }: EntriesProps) {
  const [ticked, setTicked] = useState<readonly string[]>([]);
  // Deleted items leave the selection with them.
  const selected = items.filter((item) => ticked.includes(item.id)).map((item) => item.id);

  return (
    <section aria-labelledby="gallery-entries-heading" className="flex flex-col gap-3">
      <h2 id="gallery-entries-heading" className="text-xl font-bold">
        Entries
      </h2>
      {items.length === 0 ? <p>Nothing in the gallery yet.</p> : null}
      {selected.length > 0 ? (
        <MoveToolbar
          ids={selected}
          albums={albums}
          onMoved={(message) => {
            setTicked([]);
            onNotice(message);
          }}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((item) => (
          <GalleryAdminItem
            key={item.id}
            item={item}
            albums={albums}
            selected={selected.includes(item.id)}
            onSelectedChange={(next) =>
              setTicked(next ? [...selected, item.id] : selected.filter((id) => id !== item.id))
            }
            onNotice={onNotice}
          />
        ))}
      </div>
    </section>
  );
}

type GalleryManagerProps = { items: readonly GalleryView[]; albums: readonly Album[] };

export function GalleryManager({ items, albums }: GalleryManagerProps) {
  const [notice, setNotice] = useState("");

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <p role="status">{notice}</p>
      <AlbumManager albums={albums} onNotice={setNotice} />
      <AddSection albums={albums} onNotice={setNotice} />
      <Entries items={items} albums={albums} onNotice={setNotice} />
    </div>
  );
}
