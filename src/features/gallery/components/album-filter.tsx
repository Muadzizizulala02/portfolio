import Link from "next/link";
import type { Album } from "../album-schema";

export function albumHref(slug: string | null): string {
  return slug === null ? "/gallery" : `/gallery?album=${slug}`;
}

type FilterLinkProps = {
  slug: string | null;
  label: string;
  current: boolean;
  onSelect?: (slug: string | null) => void;
};

function FilterLink({ slug, label, current, onSelect }: FilterLinkProps) {
  return (
    <li>
      <Link
        href={albumHref(slug)}
        scroll={false}
        // Runs for in-page navigation only, so opening in a new tab still works.
        onNavigate={
          onSelect &&
          ((event) => {
            event.preventDefault();
            onSelect(slug);
          })
        }
        aria-current={current ? "page" : undefined}
        className="inline-block rounded-full border bg-surface px-3 py-1 text-sm text-muted transition-colors hover:border-muted hover:text-fg aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-fg"
      >
        {label}
      </Link>
    </li>
  );
}

type AlbumFilterProps = {
  albums: readonly Album[];
  selected: string | null;
  onSelect?: (slug: string | null) => void;
};

export function AlbumFilter({ albums, selected, onSelect }: AlbumFilterProps) {
  if (albums.length === 0) return null;
  return (
    <nav aria-label="Albums">
      <ul className="flex flex-wrap gap-2">
        <FilterLink slug={null} label="All" current={selected === null} onSelect={onSelect} />
        {albums.map(({ id, name, slug }) => (
          <FilterLink
            key={id}
            slug={slug}
            label={name}
            current={selected === slug}
            onSelect={onSelect}
          />
        ))}
      </ul>
    </nav>
  );
}
