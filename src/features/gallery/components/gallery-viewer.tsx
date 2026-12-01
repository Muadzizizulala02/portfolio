"use client";

import { useEffect, useRef, type TouchEvent } from "react";
import { VideoEmbed } from "@/components/site/video-embed";
import { MediaVideo } from "@/features/media/components/media-video";
import { formatGalleryDate, type GalleryView } from "../view";

const SWIPE_THRESHOLD_PX = 50;

type Step = 1 | -1;

const isVideo = (target: EventTarget | null) => (target as Element | null)?.tagName === "VIDEO";

function useArrowKeys(move: (step: Step) => void): void {
  const latest = useRef(move);
  useEffect(() => {
    latest.current = move;
  });
  useEffect(() => {
    // On the window, because focus falls to the body when a focused control becomes disabled.
    function handleKey(event: KeyboardEvent): void {
      // A focused video uses the arrows to seek.
      if (isVideo(event.target)) return;
      if (event.key === "ArrowRight") latest.current(1);
      if (event.key === "ArrowLeft") latest.current(-1);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);
}

function useSwipe(move: (step: Step) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(event: TouchEvent) {
      const touch = event.touches[0];
      // Dragging on a video scrubs it, and two fingers zoom.
      const ignored = isVideo(event.target) || event.touches.length > 1;
      start.current = touch && !ignored ? { x: touch.clientX, y: touch.clientY } : null;
    },
    onTouchEnd(event: TouchEvent) {
      const touch = event.changedTouches[0];
      if (!start.current || !touch) return;
      const across = touch.clientX - start.current.x;
      const down = touch.clientY - start.current.y;
      start.current = null;
      if (Math.abs(across) < SWIPE_THRESHOLD_PX || Math.abs(across) < Math.abs(down)) return;
      move(across < 0 ? 1 : -1);
    },
  };
}

function Content({ item }: { item: GalleryView }) {
  const { content, alt } = item;
  if (content.type === "embed") return <VideoEmbed src={content.src} title={alt} />;
  if (content.type === "video") {
    return <MediaVideo src={content.src} title={alt} poster={content.poster ?? undefined} />;
  }
  return (
    // Plain <img>: variants are pre-generated and next/image optimization is disabled.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={content.image.src}
      srcSet={content.image.srcSet}
      sizes="100vw"
      alt={alt}
      className="max-h-[75svh] max-w-full rounded-lg object-contain"
    />
  );
}

type ControlProps = { label: string; symbol: string; disabled?: boolean; onClick: () => void };

function Control({ label, symbol, disabled, onClick }: ControlProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-full border bg-surface transition-colors enabled:hover:border-muted disabled:opacity-40"
    >
      <span aria-hidden="true">{symbol}</span>
    </button>
  );
}

type GalleryViewerProps = {
  items: readonly GalleryView[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

export function GalleryViewer({ items, index, onIndexChange, onClose }: GalleryViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const item = items[index];

  function move(step: Step): void {
    const next = index + step;
    if (next >= 0 && next < items.length) onIndexChange(next);
  }

  useArrowKeys(move);
  const swipe = useSwipe(move);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  if (!item) return null;
  return (
    <dialog
      ref={dialog}
      aria-label="Gallery viewer"
      onClose={onClose}
      {...swipe}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-bg p-4 text-fg"
    >
      <div className="flex min-h-full flex-col items-center justify-center gap-4">
        <div className="self-end">
          {/* Closing the dialog itself hands focus back to the tile that opened it. */}
          <Control label="Close" symbol="✕" onClick={() => dialog.current?.close()} />
        </div>
        {/* Keyed so that leaving a video stops it. */}
        <figure
          key={item.id}
          className="flex w-full flex-1 flex-col items-center justify-center gap-3"
        >
          <Content item={item} />
          <figcaption className="text-center">
            {item.caption ? <p>{item.caption}</p> : null}
            <p className="text-sm text-muted">{formatGalleryDate(item.date)}</p>
          </figcaption>
        </figure>
        <div className="flex items-center gap-4">
          <Control
            label="Previous item"
            symbol="←"
            disabled={index === 0}
            onClick={() => move(-1)}
          />
          <Control
            label="Next item"
            symbol="→"
            disabled={index === items.length - 1}
            onClick={() => move(1)}
          />
        </div>
      </div>
    </dialog>
  );
}
