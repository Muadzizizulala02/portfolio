import Link from "next/link";
import type { Album } from "../album-schema";

type FilterLinkProps = { href: string; label: string; current: boolean };

function FilterLink({ href, label, current }: FilterLinkProps) {
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={current ? "page" : undefined}
        className="inline-block rounded-full border bg-surface px-3 py-1 text-sm text-muted transition-colors hover:border-muted hover:text-fg aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-fg"
      >
        {label}
      </Link>
    </li>
  );
}

type AlbumFilterProps = { albums: readonly Album[]; selected: string | null };

export function AlbumFilter({ albums, selected }: AlbumFilterProps) {
  if (albums.length === 0) return null;
  return (
    <nav aria-label="Albums">
      <ul className="flex flex-wrap gap-2">
        <FilterLink href="/gallery" label="All" current={selected === null} />
        {albums.map(({ id, name, slug }) => (
          <FilterLink
            key={id}
            href={`/gallery?album=${slug}`}
            label={name}
            current={selected === slug}
          />
        ))}
      </ul>
    </nav>
  );
}
