// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const usePathname = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ usePathname }));

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { ThemeProvider } from "./theme-provider";

function renderHeader() {
  return render(
    <ThemeProvider>
      <SiteHeader ownerName="Ada Lovelace" />
    </ThemeProvider>,
  );
}

afterEach(cleanup);

describe("SiteHeader", () => {
  it("links the Owner's name home and offers About, Projects, Blog and Gallery plus the theme toggle", () => {
    usePathname.mockReturnValue("/");
    renderHeader();

    expect(screen.getByRole("link", { name: "Ada Lovelace" }).getAttribute("href")).toBe("/");
    const nav = screen.getByRole("navigation", { name: "Main" });
    const links = within(nav)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["About", "/about"],
      ["Projects", "/projects"],
      ["Blog", "/blog"],
      ["Gallery", "/gallery"],
    ]);
    expect(screen.getByRole("button", { name: /theme/i })).toBeTruthy();
  });

  it("marks the current section, including nested routes", () => {
    usePathname.mockReturnValue("/blog/why-postgres");
    renderHeader();

    expect(screen.getByRole("link", { name: "Blog" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "About" }).getAttribute("aria-current")).toBeNull();
  });
});

describe("SiteFooter", () => {
  it("shows the Owner's name with the current year", () => {
    render(<SiteFooter ownerName="Ada Lovelace" />);
    expect(screen.getByRole("contentinfo").textContent).toBe(
      `© ${new Date().getUTCFullYear()} Ada Lovelace`,
    );
  });
});
