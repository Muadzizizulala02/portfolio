import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

// The create-next-app placeholder at "/" is replaced by the (site) home page in Task 14.
const ALLOWED_FILES = new Set(["app/page.tsx"]);

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black";
const COLOR_UTILITY =
  "text|bg|border|border-[trblxyse]|ring|ring-offset|outline|fill|stroke|divide|from|via|to|placeholder|decoration|accent|caret|shadow";
const RAW_PALETTE_CLASS = new RegExp(
  `(?<![\\w-])(?:${COLOR_UTILITY})-(?:${PALETTE})(?:-\\d{2,3})?(?:\\/[\\w.\\[\\]]+)?(?![\\w-])`,
  "g",
);
const ARBITRARY_COLOR_CLASS = /(?<![\w-])[a-z-]+-\[(?:#|rgb|hsl|oklch|color-mix)[^\]]*\]/g;

function sourceFiles(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(sep).join("/"))
    .filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file))
    .filter((file) => !ALLOWED_FILES.has(file));
}

function findRawColors(source: string): string[] {
  return [
    ...(source.match(RAW_PALETTE_CLASS) ?? []),
    ...(source.match(ARBITRARY_COLOR_CLASS) ?? []),
  ];
}

describe("design tokens", () => {
  it("detects palette and arbitrary colour classes, and ignores token classes", () => {
    expect(
      findRawColors('className="text-red-700 dark:bg-zinc-900/50 hover:border-black"'),
    ).toEqual(["text-red-700", "bg-zinc-900/50", "border-black"]);
    expect(findRawColors('className="hover:bg-[#383838]"')).toEqual(["bg-[#383838]"]);
    expect(findRawColors('className="text-muted bg-surface border-border text-danger"')).toEqual(
      [],
    );
    expect(findRawColors("const grayscale = 'text-greyish'; white-space")).toEqual([]);
  });

  it("keeps component sources on theme tokens instead of raw Tailwind colours", () => {
    const files = sourceFiles();
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.flatMap((file) =>
      findRawColors(readFileSync(join(SRC, file), "utf8")).map((match) => `${file}: ${match}`),
    );
    expect(offenders, `Use theme tokens (text-fg, text-muted, text-danger, bg-surface…)`).toEqual(
      [],
    );
  });
});
