// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { galleryView } from "@tests/gallery-fixtures";
import { GalleryGrid } from "./gallery-grid";

const items = [
  galleryView({ id: "a", alt: "Beach", aspect: 2 }),
  galleryView({
    id: "b",
    alt: "Clip",
    content: { type: "video", src: "https://cdn.example.com/clip", poster: null },
  }),
  galleryView({
    id: "c",
    alt: "Talk",
    content: { type: "embed", src: "https://player.vimeo.com/video/1" },
  }),
];

afterEach(cleanup);

describe("GalleryGrid", () => {
  it("lists a button per item in order and reports the selection", () => {
    const onSelect = vi.fn();
    render(<GalleryGrid items={items} onSelect={onSelect} />);

    const buttons = screen.getAllByRole("button");
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Beach",
      "Clip",
      "Talk",
    ]);
    fireEvent.click(buttons[1]!);
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it("marks videos with a hidden play icon and plays nothing in place", () => {
    const { container } = render(<GalleryGrid items={items} onSelect={vi.fn()} />);

    const icons = screen
      .getAllByRole("button")
      .map((button) => button.querySelector("[data-play-icon][aria-hidden='true']") !== null);
    expect(icons).toEqual([false, true, true]);
    expect(container.querySelector("video, iframe")).toBeNull();
  });

  it("positions each item for both column counts", () => {
    const { container } = render(<GalleryGrid items={items} onSelect={vi.fn()} />);

    const third = container.querySelectorAll("li")[2]!;
    const value = (name: string) => third.style.getPropertyValue(name);
    expect([value("--c2"), value("--a2"), value("--r2")]).toEqual(["1", "1", "1"]);
    expect([value("--c3"), value("--a3"), value("--r3")]).toEqual(["2", "0", "0"]);
    expect(container.querySelector("ul")!.style.getPropertyValue("--h2")).toBe(
      "max(calc(2 * var(--col) + 0 * var(--gap)), calc(2 * var(--col) + 1 * var(--gap)))",
    );
  });
});
