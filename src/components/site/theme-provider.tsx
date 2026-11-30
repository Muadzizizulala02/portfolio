"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

type ThemeProviderProps = {
  children: ReactNode;
  defaultTheme?: "system" | "light" | "dark";
  enableSystem?: boolean;
};

// React warns about executable <script> tags rendered on the client. The theme script only
// needs to run from the server HTML, so client renders mark it as an inert data block.
const scriptProps = typeof window === "undefined" ? undefined : { type: "text/plain" };

export function ThemeProvider({
  children,
  defaultTheme = "system",
  enableSystem = true,
}: ThemeProviderProps) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme={defaultTheme}
      enableSystem={enableSystem}
      disableTransitionOnChange
      scriptProps={scriptProps}
    >
      {children}
    </NextThemesProvider>
  );
}
