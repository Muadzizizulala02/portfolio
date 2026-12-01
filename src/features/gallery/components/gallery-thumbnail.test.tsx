// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GalleryThumbnail } from "./gallery-thumbnail";

const image = { src: "https://cdn.example.com/a.webp" };
const placeholder = () => document.querySelector("[data-photo-placeholder]");
const show = (props: Partial<Parameters<typeof GalleryThumbnail>[0]> = {}) =>
  render(<GalleryThumbnail image={image} alt="Beach" sizes="50vw" placeholder {...props} />);

describe("GalleryThumbnail placeholder", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("pulses behind the photo until it has loaded", () => {
    show();

    expect(placeholder()?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.load(screen.getByRole("img", { name: "Beach" }));

    expect(placeholder()).toBeNull();
  });

  it("is skipped for a photo that loaded before the page became interactive", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(800);

    show();

    expect(placeholder()).toBeNull();
  });

  it("returns for a different photo", () => {
    const view = show();
    fireEvent.load(screen.getByRole("img", { name: "Beach" }));

    view.rerender(
      <GalleryThumbnail image={{ src: "b.webp" }} alt="Beach" sizes="50vw" placeholder />,
    );

    expect(placeholder()).toBeTruthy();
  });

  it("stops pulsing when the photo fails", () => {
    show();

    fireEvent.error(screen.getByRole("img", { name: "Beach" }));

    expect(placeholder()).toBeNull();
    expect(screen.getByRole("img", { name: "Beach" }).tagName).not.toBe("IMG");
  });

  it("is off unless asked for", () => {
    show({ placeholder: false });
    expect(placeholder()).toBeNull();
  });
});
