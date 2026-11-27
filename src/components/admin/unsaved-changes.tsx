"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useOnSaved } from "./use-on-saved";

type UnsavedChanges = { dirty: boolean; setDirty: (dirty: boolean) => void };

const UnsavedChangesContext = createContext<UnsavedChanges>({
  dirty: false,
  setDirty: () => undefined,
});

// Lets an edit form tell controls outside it (publish buttons) that it has unsaved edits.
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const [dirty, setDirty] = useState(false);
  const value = useMemo(() => ({ dirty, setDirty }), [dirty]);
  return <UnsavedChangesContext value={value}>{children}</UnsavedChangesContext>;
}

export function useUnsavedChanges(): UnsavedChanges {
  return useContext(UnsavedChangesContext);
}

type TrackedForm = { saved: boolean; markEdited: () => void };

// Dirty from the first edit until a save succeeds with no further edits since it was sent.
export function useTrackUnsaved({ saved, markEdited }: TrackedForm): () => void {
  const { setDirty } = useUnsavedChanges();
  useOnSaved(saved, () => setDirty(false));
  return useCallback(() => {
    markEdited();
    setDirty(true);
  }, [markEdited, setDirty]);
}
