const COLOR_TOKENS = [
  { token: "--bg", utility: "bg-bg", light: "#fafafa", dark: "#161618", role: "Page background" },
  { token: "--surface", utility: "bg-surface", light: "#ffffff", dark: "#1e1e21", role: "Cards, code, chips" },
  { token: "--fg", utility: "text-fg", light: "#232326", dark: "#ededef", role: "Body text and headings" },
  { token: "--muted", utility: "text-muted", light: "#5f5f66", dark: "#a0a0a8", role: "Secondary text, dates" },
  { token: "--border", utility: "border-border", light: "#e3e3e6", dark: "#2e2e33", role: "Hairlines and outlines" },
  { token: "--accent", utility: "bg-accent", light: "#9c5300", dark: "#f2b544", role: "Links, focus, highlights" },
  { token: "--accent-fg", utility: "text-accent-fg", light: "#ffffff", dark: "#1d1300", role: "Text on accent" },
] as const;

const TYPE_SCALE = [
  { name: "Display", className: "font-display text-4xl font-bold sm:text-display", sample: "Software that holds up" },
  { name: "Heading 2", className: "text-2xl font-semibold tracking-tight", sample: "Selected projects" },
  { name: "Heading 3", className: "text-xl font-semibold tracking-tight", sample: "Rebuilding the upload pipeline" },
  { name: "Lead", className: "text-lg leading-relaxed text-muted", sample: "I build web applications and write about the decisions behind them." },
  { name: "Body", className: "text-base leading-relaxed", sample: "Body copy sits at 16px with relaxed leading so paragraphs stay comfortable at a 42rem measure." },
  { name: "Small", className: "text-sm text-muted", sample: "Captions, meta and footer text." },
  { name: "Mono", className: "font-mono text-xs text-muted", sample: "14 Oct 2026" },
] as const;

export function TypeScale() {
  return (
    <dl className="flex flex-col gap-6">
      {TYPE_SCALE.map(({ name, className, sample }) => (
        <div key={name} className="flex flex-col gap-1.5">
          <dt className="font-mono text-xs text-muted">{name}</dt>
          <dd className={className}>{sample}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ColorSwatches() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {COLOR_TOKENS.map(({ token, utility, light, dark, role }) => (
        <li key={token} className="flex items-center gap-3 rounded-lg border bg-surface p-3">
          <span
            className="size-11 shrink-0 rounded-md border"
            style={{ backgroundColor: `var(${token})` }}
          />
          <span className="flex min-w-0 flex-col">
            <code className="font-mono text-sm">{token}</code>
            <span className="text-sm text-muted">{role}</span>
            <span className="flex flex-wrap gap-x-2 font-mono text-xs text-muted">
              <span>{utility}</span>
              <span>light {light}</span>
              <span>dark {dark}</span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
