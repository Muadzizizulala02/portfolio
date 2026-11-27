// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";

function renderToggle(defaultTheme: "light" | "dark") {
  return render(
    <ThemeProvider defaultTheme={defaultTheme} enableSystem={false}>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

const root = () => document.documentElement.classList;

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
});

afterEach(cleanup);

describe("ThemeToggle", () => {
  it("switches the html class from light to dark and relabels for the next theme", () => {
    renderToggle("light");
    expect(root().contains("light")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(root().contains("dark")).toBe(true);
    expect(root().contains("light")).toBe(false);
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeTruthy();
  });

  it("switches from dark back to light", () => {
    renderToggle("dark");

    fireEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));

    expect(root().contains("light")).toBe(true);
    expect(root().contains("dark")).toBe(false);
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeTruthy();
  });

  it("remembers the chosen theme", () => {
    renderToggle("light");
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("is a focusable native button so the keyboard can reach and press it", () => {
    renderToggle("dark");
    const button = screen.getByRole("button", { name: "Switch to light theme" });
    expect(button.getAttribute("type")).toBe("button");

    act(() => button.focus());

    expect(document.activeElement).toBe(button);
  });

  it("renders the theme script as an inert data block on the client", () => {
    const error = vi.spyOn(console, "error");
    const { container } = renderToggle("dark");
    expect(container.querySelector("script")?.getAttribute("type")).toBe("text/plain");
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
