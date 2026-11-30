import { SimpleIcon } from "@/components/simple-icon";
import type { SocialLink } from "@/features/profile/schema";
import { ExternalLink } from "./external-link";

export function SocialLinks({ links }: { links: readonly SocialLink[] }) {
  if (links.length === 0) return null;
  return (
    <ul aria-label="Social links" className="flex flex-wrap gap-x-5 gap-y-2">
      {links.map((link) => (
        <li key={link.id}>
          <ExternalLink
            href={link.url}
            className="inline-flex items-center gap-2 rounded-md text-[0.9375rem] text-muted transition-colors hover:text-fg"
          >
            <span aria-hidden="true">
              <SimpleIcon slug={link.platform} className="size-4" />
            </span>
            {link.label}
          </ExternalLink>
        </li>
      ))}
    </ul>
  );
}
