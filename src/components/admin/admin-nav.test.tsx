// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const usePathname = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ usePathname }));

import { AdminNav } from "./admin-nav";

afterEach(cleanup);

describe("AdminNav", () => {
  it("links to every admin section and offers sign out", () => {
    usePathname.mockReturnValue("/admin");
    render(<AdminNav signOutAction={vi.fn()} />);
    const nav = screen.getByRole("navigation", { name: "Admin" });
    const links = Array.from(nav.querySelectorAll("a")).map((a) => [
      a.textContent,
      a.getAttribute("href"),
    ]);
    expect(links).toEqual([
      ["Profile", "/admin/profile"],
      ["Skills", "/admin/skills"],
      ["Experience", "/admin/experience"],
      ["Projects", "/admin/projects"],
      ["Certificates", "/admin/certificates"],
      ["Gallery", "/admin/gallery"],
      ["Posts", "/admin/posts"],
    ]);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("marks the current section, including nested routes", () => {
    usePathname.mockReturnValue("/admin/projects/new");
    render(<AdminNav signOutAction={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Projects" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("link", { name: "Profile" }).hasAttribute("aria-current")).toBe(false);
  });
});
