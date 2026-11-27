"use client";

import { useEffect, useRef } from "react";

// Fires once per false-to-true change of `saved`, even if the caller passes a new callback each render.
export function useOnSaved(saved: boolean, onSaved: (() => void) | undefined): void {
  const latest = useRef(onSaved);
  useEffect(() => {
    latest.current = onSaved;
  });
  useEffect(() => {
    if (saved) latest.current?.();
  }, [saved]);
}
