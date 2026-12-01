"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import type { Album } from "../album-schema";
import { AlbumFilter, albumHref } from "./album-filter";
import { GalleryTilesSkeleton } from "./gallery-skeleton";

type AlbumSwitcherProps = {
  albums: readonly Album[];
  selected: string | null;
  children: ReactNode;
};

// The filters stay in place while the next album loads; only the photos become a skeleton.
export function AlbumSwitcher({ albums, selected, children }: AlbumSwitcherProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<string | null>(null);

  function select(slug: string | null): void {
    if (!pending && slug === selected) return;
    // Set outside the transition, so the highlight moves at once.
    setTarget(slug);
    startTransition(() => router.push(albumHref(slug), { scroll: false }));
  }

  return (
    <>
      <AlbumFilter albums={albums} selected={pending ? target : selected} onSelect={select} />
      {pending ? (
        <>
          <p role="status" className="sr-only">
            Loading album
          </p>
          <GalleryTilesSkeleton />
        </>
      ) : (
        children
      )}
    </>
  );
}
