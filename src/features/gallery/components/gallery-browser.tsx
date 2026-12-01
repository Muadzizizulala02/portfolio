"use client";

import { useState } from "react";
import type { ApiResponse } from "@/lib/api-response";
import type { GalleryView } from "../view";
import { GalleryGrid } from "./gallery-grid";
import { GalleryTilesSkeleton } from "./gallery-skeleton";
import { GalleryViewer } from "./gallery-viewer";

const FAILED_MESSAGE = "Could not load more. Please try again.";
const NEXT_BATCH_PLACEHOLDERS = 6;

type Page = { items: GalleryView[]; hasMore: boolean };

type GalleryBrowserProps = {
  album: string | null; // slug of the filtered album
  initialItems: GalleryView[];
  initialHasMore: boolean;
};

async function fetchPage(offset: number, album: string | null): Promise<Page> {
  const filter = album ? `&album=${encodeURIComponent(album)}` : "";
  const response = await fetch(`/api/gallery?offset=${offset}${filter}`);
  const body = (await response.json()) as ApiResponse<Page>;
  if (!body.success || !body.data) throw new Error(body.error ?? FAILED_MESSAGE);
  return body.data;
}

function appendNew(shown: GalleryView[], received: GalleryView[]): GalleryView[] {
  const ids = new Set(shown.map((item) => item.id));
  return [...shown, ...received.filter((item) => !ids.has(item.id))];
}

function usePages({ album, initialItems, initialHasMore }: GalleryBrowserProps) {
  const [items, setItems] = useState(initialItems);
  // Counts what the server has sent, so a page of repeats still moves forward.
  const [offset, setOffset] = useState(initialItems.length);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function loadMore(): Promise<void> {
    setLoading(true);
    setFailed(false);
    try {
      const page = await fetchPage(offset, album);
      setItems((shown) => appendNew(shown, page.items));
      setOffset(offset + page.items.length);
      setHasMore(page.hasMore);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return { items, hasMore, loading, failed, loadMore };
}

export function GalleryBrowser(props: GalleryBrowserProps) {
  const { items, hasMore, loading, failed, loadMore } = usePages(props);
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="w-full">
        <GalleryGrid items={items} onSelect={setSelected} />
      </div>
      {loading ? (
        <div className="w-full">
          <GalleryTilesSkeleton count={NEXT_BATCH_PLACEHOLDERS} />
        </div>
      ) : null}
      {failed ? (
        <p role="alert" className="text-danger">
          {FAILED_MESSAGE}
        </p>
      ) : null}
      {hasMore ? (
        <button
          type="button"
          disabled={loading}
          onClick={loadMore}
          className="rounded-md border bg-surface px-4 py-2 transition-colors enabled:hover:border-muted disabled:opacity-60"
        >
          {loading ? "Loading…" : "Load more"}
        </button>
      ) : null}
      {selected === null ? null : (
        <GalleryViewer
          items={items}
          index={selected}
          onIndexChange={setSelected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}
