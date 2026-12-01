import Link from "next/link";
import { Container } from "./container";
import { SiteNav } from "./site-nav";
import { ThemeToggle } from "./theme-toggle";

export function SiteHeader({ ownerName }: { ownerName: string }) {
  return (
    <header className="border-b">
      <Container className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
        <Link
          href="/"
          className="font-display rounded-md text-lg font-bold tracking-tight transition-colors hover:text-accent"
        >
          {ownerName}
        </Link>
        <div className="flex items-center gap-1 sm:gap-3">
          <SiteNav />
          <ThemeToggle />
        </div>
      </Container>
    </header>
  );
}
