// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const searchFn = vi.hoisted(() => vi.fn());

import { IconPicker } from "./icon-picker";

const github = { slug: "github", title: "GitHub", hex: "181717" };
const gitlab = { slug: "gitlab", title: "GitLab", hex: "FC6D26" };

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function hiddenValue(container: HTMLElement): string | undefined {
  return container.querySelector<HTMLInputElement>('input[type="hidden"]')?.value;
}

describe("IconPicker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    searchFn.mockReset().mockResolvedValue({ success: true, data: [github, gitlab] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("keeps the chosen slug in a named hidden input", () => {
    const { container } = render(
      <IconPicker search={searchFn} name="platform" value="github" onChange={vi.fn()} />,
    );
    const hidden = container.querySelector<HTMLInputElement>('input[type="hidden"]');
    expect(hidden?.name).toBe("platform");
    expect(hidden?.value).toBe("github");
    expect(screen.getByText("github")).toBeTruthy();
  });

  it("searches after a 300 ms debounce and lists the results", async () => {
    render(<IconPicker search={searchFn} name="platform" value="" onChange={vi.fn()} />);
    const search = screen.getByRole("searchbox");

    fireEvent.change(search, { target: { value: "gi" } });
    fireEvent.change(search, { target: { value: "git" } });
    await advance(299);
    expect(searchFn).not.toHaveBeenCalled();

    await advance(1);
    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(searchFn).toHaveBeenCalledWith("git");
    expect(screen.getByRole("button", { name: "GitHub" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "GitLab" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("2 icons found");
  });

  it("reports the selection and shows the chosen title", async () => {
    const onChange = vi.fn();
    const { container, rerender } = render(
      <IconPicker search={searchFn} name="platform" value="" onChange={onChange} />,
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "git" } });
    await advance(300);

    fireEvent.click(screen.getByRole("button", { name: "GitLab" }));
    expect(onChange).toHaveBeenCalledWith("gitlab", gitlab);

    rerender(<IconPicker search={searchFn} name="platform" value="gitlab" onChange={onChange} />);
    expect(hiddenValue(container)).toBe("gitlab");
    expect(screen.getByText("GitLab", { selector: "[data-selected]" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "GitLab" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("does not search for a blank query", async () => {
    render(<IconPicker search={searchFn} name="platform" value="" onChange={vi.fn()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "   " } });
    await advance(300);
    expect(searchFn).not.toHaveBeenCalled();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("shows a message when nothing matches", async () => {
    searchFn.mockResolvedValue({ success: true, data: [] });
    render(<IconPicker search={searchFn} name="platform" value="" onChange={vi.fn()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    await advance(300);
    expect(screen.getByRole("status").textContent).toBe("No icons found");
  });

  it("shows the error when the search fails", async () => {
    searchFn.mockResolvedValue({ success: false, error: "Search is limited" });
    render(<IconPicker search={searchFn} name="platform" value="" onChange={vi.fn()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "x" } });
    await advance(300);
    expect(screen.getByRole("alert").textContent).toBe("Search is limited");
  });

  it("shows a generic error when the action throws", async () => {
    searchFn.mockRejectedValue(new Error("network"));
    render(<IconPicker search={searchFn} name="platform" value="" onChange={vi.fn()} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "x" } });
    await advance(300);
    expect(screen.getByRole("alert").textContent).toBe("Search is unavailable");
  });

  it("discards results from a superseded search", async () => {
    let resolveFirst: (value: unknown) => void = () => undefined;
    searchFn
      .mockImplementationOnce(() => new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce({ success: true, data: [gitlab] });
    render(<IconPicker search={searchFn} name="platform" value="" onChange={vi.fn()} />);
    const search = screen.getByRole("searchbox");

    fireEvent.change(search, { target: { value: "one" } });
    await advance(300);
    fireEvent.change(search, { target: { value: "two" } });
    await advance(300);
    await act(async () => resolveFirst({ success: true, data: [github] }));

    expect(screen.queryByRole("button", { name: "GitHub" })).toBeNull();
    expect(screen.getByRole("button", { name: "GitLab" })).toBeTruthy();
  });
  it("keeps the debounce running when the parent passes a new search function each render", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <IconPicker
        search={(query) => searchFn(query)}
        name="platform"
        value=""
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "git" } });
    await advance(200);
    rerender(
      <IconPicker
        search={(query) => searchFn(query)}
        name="platform"
        value=""
        onChange={onChange}
      />,
    );
    await advance(100);
    expect(searchFn).toHaveBeenCalledTimes(1);
  });
});
