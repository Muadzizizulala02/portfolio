"use client";

import { useEffect, useRef, useState } from "react";

type ConfirmDeleteProps = {
  subject: string;
  triggerText?: string;
  className: string;
  pending: boolean;
  onConfirm: () => void;
};

export function ConfirmDelete({
  subject,
  triggerText = "Delete",
  className,
  pending,
  onConfirm,
}: ConfirmDeleteProps) {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (confirming) {
      keepRef.current?.focus();
    } else if (cancelled.current) {
      cancelled.current = false;
      triggerRef.current?.focus();
    }
  }, [confirming]);

  if (!confirming) {
    return (
      <button
        ref={triggerRef}
        type="button"
        className={className}
        aria-label={`Delete ${subject}`}
        disabled={pending}
        onClick={() => setConfirming(true)}
      >
        {triggerText}
      </button>
    );
  }
  return (
    <>
      <button
        type="button"
        className={`${className} border-danger text-danger`}
        disabled={pending}
        onClick={onConfirm}
      >
        Confirm delete
      </button>
      <button
        ref={keepRef}
        type="button"
        className={className}
        aria-label={`Keep ${subject}`}
        onClick={() => {
          cancelled.current = true;
          setConfirming(false);
        }}
      >
        Keep
      </button>
    </>
  );
}
