"use client";

import { useState } from "react";
import type { GalleryView } from "../view";
import { GalleryAdminItem } from "./gallery-admin-item";
import { GalleryLinkForm } from "./gallery-link-form";
import { GalleryUploader } from "./gallery-uploader";

export function GalleryManager({ items }: { items: readonly GalleryView[] }) {
  const [notice, setNotice] = useState("");

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <p role="status">{notice}</p>
      <section aria-labelledby="add-gallery-heading" className="flex max-w-xl flex-col gap-4">
        <h2 id="add-gallery-heading" className="text-xl font-bold">
          Add to the gallery
        </h2>
        <GalleryUploader />
        <GalleryLinkForm onSaved={() => setNotice("Video added.")} />
      </section>
      <section aria-labelledby="gallery-entries-heading" className="flex flex-col gap-3">
        <h2 id="gallery-entries-heading" className="text-xl font-bold">
          Entries
        </h2>
        {items.length === 0 ? <p>Nothing in the gallery yet.</p> : null}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {items.map((item) => (
            <GalleryAdminItem key={item.id} item={item} onNotice={setNotice} />
          ))}
        </div>
      </section>
    </div>
  );
}
