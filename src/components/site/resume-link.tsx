import type { Media } from "@/features/media/schema";
import { mediaUrl } from "@/features/media/url";

export function ResumeLink({ resume }: { resume: Media }) {
  return (
    <a
      href={mediaUrl(resume)}
      download
      className="inline-flex items-center gap-2 self-start rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90"
    >
      Download résumé <span className="text-xs opacity-80">(PDF)</span>
    </a>
  );
}
