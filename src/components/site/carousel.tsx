"use client";

import { Children, useRef, useState, type ReactNode } from "react";

type ControlProps = { label: string; symbol: string; disabled: boolean; onClick: () => void };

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

export function Carousel({ label, children }: { label: string; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const slides = Children.toArray(children);

  function handleScroll(): void {
    const element = track.current;
    if (element?.clientWidth) setCurrent(Math.round(element.scrollLeft / element.clientWidth));
  }

  function move(direction: 1 | -1): void {
    const element = track.current;
    element?.scrollBy({ left: direction * element.clientWidth });
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <ul
        ref={track}
        aria-label={label}
        tabIndex={0}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto scroll-smooth motion-reduce:scroll-auto"
      >
        {slides.map((slide, index) => (
          <li key={index} className="w-full shrink-0 snap-center">
            {slide}
          </li>
        ))}
      </ul>
      {slides.length > 1 ? (
        <div className="flex items-center justify-center gap-4">
          <Control
            label="Previous slide"
            symbol="←"
            disabled={current === 0}
            onClick={() => move(-1)}
          />
          <p aria-live="polite" className="font-mono text-xs text-muted">
            {current + 1} / {slides.length}
          </p>
          <Control
            label="Next slide"
            symbol="→"
            disabled={current === slides.length - 1}
            onClick={() => move(1)}
          />
        </div>
      ) : null}
    </div>
  );
}
