import { ImageResponse } from "next/og";
import type { OgCard } from "./og-card";

export const OG_SIZE = { width: 1200, height: 630 } as const;

// ImageResponse cannot read CSS variables, so these mirror the dark theme tokens in globals.css.
const COLORS = {
  bg: "#161618",
  fg: "#ededef",
  muted: "#a0a0a8",
  border: "#2e2e33",
  accent: "#f2b544",
};

function OgCardView({ card }: { card: OgCard }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: 72,
        background: COLORS.bg,
        borderLeft: `16px solid ${COLORS.accent}`,
        color: COLORS.fg,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", fontSize: 68, fontWeight: 700, lineHeight: 1.1 }}>
          {card.title}
        </div>
        <div style={{ display: "flex", fontSize: 34, lineHeight: 1.35, color: COLORS.muted }}>
          {card.subtitle}
        </div>
      </div>
      <div
        style={{
          display: "flex",
          borderTop: `2px solid ${COLORS.border}`,
          paddingTop: 28,
          fontSize: 30,
          color: COLORS.accent,
        }}
      >
        {card.owner}
      </div>
    </div>
  );
}

// ImageResponse defaults to a one-year immutable cache outside development. Its options.headers are
// spread after that default (@vercel/og index.node.js:20581), so this lowercase key replaces it.
export function renderOgImage(card: OgCard, cacheControl: string): ImageResponse {
  return new ImageResponse(<OgCardView card={card} />, {
    ...OG_SIZE,
    headers: { "cache-control": cacheControl },
  });
}
