import type { ReactNode } from "react";

type SectionProps = {
  id: string;
  title: string;
  children: ReactNode;
};

export function Section({ id, title, children }: SectionProps) {
  const headingId = `${id}-title`;
  return (
    <section id={id} aria-labelledby={headingId} className="flex flex-col gap-6 border-t pt-10">
      <h2 id={headingId} className="text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function PageHeader({ title, intro }: { title: string; intro?: string }) {
  return (
    <header className="flex flex-col gap-5">
      <h1 className="font-display text-4xl font-bold sm:text-display">{title}</h1>
      {intro ? <p className="text-lg leading-relaxed text-muted">{intro}</p> : null}
    </header>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="text-muted">{children}</p>;
}
