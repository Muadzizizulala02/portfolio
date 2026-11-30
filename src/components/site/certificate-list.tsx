import type { Certificate } from "@/features/certificates/schema";
import { mediaUrl } from "@/features/media/url";
import { ExternalLink } from "./external-link";

// Each half of the loop must be wider than the column, or a gap scrolls into view.
const MIN_CARDS_PER_HALF = 8;
const SECONDS_PER_CARD = 4;

type CardProps = { certificate: Certificate; duplicate: boolean };

function CertificateCard({ certificate, duplicate }: CardProps) {
  const { title, media } = certificate;
  return (
    <li
      aria-hidden={duplicate || undefined}
      className={`w-40 shrink-0 pr-3 ${duplicate ? "marquee-duplicate" : ""}`}
    >
      <ExternalLink
        href={mediaUrl(media)}
        tabIndex={duplicate ? -1 : undefined}
        className="flex h-full flex-col gap-2 rounded-lg border bg-surface p-3 transition-colors hover:border-muted"
      >
        <span aria-hidden="true" className="font-mono text-xs font-medium text-accent">
          PDF
        </span>
        <span className="line-clamp-3 text-sm leading-snug">{title}</span>
      </ExternalLink>
    </li>
  );
}

export function CertificateList({ certificates }: { certificates: readonly Certificate[] }) {
  if (certificates.length === 0) return null;
  const repeats = Math.ceil(MIN_CARDS_PER_HALF / certificates.length);
  const perHalf = repeats * certificates.length;
  const cards = Array.from({ length: perHalf * 2 }, (_, index) => ({
    certificate: certificates[index % certificates.length]!,
    duplicate: index >= certificates.length,
  }));

  return (
    <div className="marquee">
      <ul
        aria-label="Certificates"
        className="marquee-track"
        style={{ animationDuration: `${perHalf * SECONDS_PER_CARD}s` }}
      >
        {cards.map((card, index) => (
          <CertificateCard key={index} {...card} />
        ))}
      </ul>
    </div>
  );
}
