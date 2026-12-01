"use client";

import { useState } from "react";
import { SortableList } from "@/components/admin/sortable-list";
import { useReorder } from "@/components/admin/use-reorder";
import { reorderAlbums } from "../album-actions";
import type { Album } from "../album-schema";
import { AlbumForm, AlbumRow } from "./album-row";

type AlbumManagerProps = {
  albums: readonly Album[];
  onNotice: (message: string) => void;
};

export function AlbumManager({ albums, onNotice }: AlbumManagerProps) {
  const [newFormKey, setNewFormKey] = useState(0);
  const { items, onReorder, error } = useReorder(albums, reorderAlbums);

  return (
    <section aria-labelledby="albums-heading" className="flex max-w-xl flex-col gap-4">
      <h2 id="albums-heading" className="text-xl font-bold">
        Albums
      </h2>
      <AlbumForm
        key={newFormKey}
        onSaved={() => {
          setNewFormKey((key) => key + 1);
          onNotice("Album added.");
        }}
      />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {items.length === 0 ? <p>No albums yet.</p> : null}
      <SortableList
        label="Albums"
        items={items}
        itemLabel={(album) => album.name}
        onReorder={onReorder}
        renderItem={(album) => <AlbumRow album={album} onNotice={onNotice} />}
      />
    </section>
  );
}
