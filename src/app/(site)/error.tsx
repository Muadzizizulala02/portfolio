"use client";

import { PageHeader } from "@/components/site/section";

type SiteErrorProps = {
  error: unknown;
  retry: () => void;
  reset: () => void;
};

// The error is deliberately not rendered: details stay in the server logs, matched by digest.
export default function SiteError({ retry }: SiteErrorProps) {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Something went wrong"
        intro="This page could not be loaded right now. Please try again in a moment."
      />
      <button
        type="button"
        onClick={() => retry()}
        className="self-start rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90"
      >
        Try again
      </button>
    </div>
  );
}
