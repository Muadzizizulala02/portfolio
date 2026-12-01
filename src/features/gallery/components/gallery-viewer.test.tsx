// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { galleryView } from "@tests/gallery-fixtures";
import { GalleryViewer } from "./gallery-viewer";

// A real iframe makes the DOM environment try to load it and log errors; video-embed.test.tsx covers it.
vi.mock("@/components/site/video-embed", () => ({
  VideoEmbed: ({ src }: { src: string }) => <div data-embed-src={src} />,
}));

const items = [
  galleryView({ id: "a", alt: "Beach", caption: "Beach" }),
  galleryView({
    id: "b",
    alt: "Clip",
    content: {
      type: "video",
      src: "https://cdn.example.com/clip",
      poster: "https://cdn.example.com/poster.webp",
    },
  }),
  galleryView({
    id: "c",
    alt: "Talk",
    content: { type: "embed", src: "https://player.vimeo.com/video/1" },
  }),
];

function open(index: number) {
  const onIndexChange = vi.fn();
  const onClose = vi.fn();
  render(
    <GalleryViewer items={items} index={index} onIndexChange={onIndexChange} onClose={onClose} />,
  );
  const dialog = screen.getByRole("dialog", { name: "Gallery viewer" });
  return { dialog, onIndexChange, onClose };
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const key = (target: Element, name: string) => fireEvent.keyDown(target, { key: name });

function swipe(target: Element, from: number, to: number, fromY = 100, toY = 100): void {
  fireEvent.touchStart(target, { touches: [{ clientX: from, clientY: fromY }] });
  fireEvent.touchEnd(target, { changedTouches: [{ clientX: to, clientY: toY }] });
}

afterEach(cleanup);

describe("GalleryViewer", () => {
  it("opens as a modal showing the caption and date", () => {
    const { dialog } = open(0);

    expect((dialog as HTMLDialogElement).open).toBe(true);
    expect(dialog.textContent).toContain("Beach");
    expect(dialog.textContent).toContain("1 Dec 2026");
  });

  it.each([
    [0, [true, false]],
    [1, [false, false]],
    [2, [false, true]],
  ])("disables the controls at the ends (item %i)", (index, disabled) => {
    open(index);
    expect([button("Previous item").disabled, button("Next item").disabled]).toEqual(disabled);
  });

  it("moves with the buttons and arrow keys", () => {
    const { dialog, onIndexChange } = open(1);

    fireEvent.click(button("Next item"));
    fireEvent.click(button("Previous item"));
    key(dialog, "ArrowRight");
    key(dialog, "ArrowLeft");

    expect(onIndexChange.mock.calls).toEqual([[2], [0], [2], [0]]);
  });

  it("does not move past either end", () => {
    const first = open(0);
    key(first.dialog, "ArrowLeft");
    expect(first.onIndexChange).not.toHaveBeenCalled();
    cleanup();

    const last = open(2);
    key(last.dialog, "ArrowRight");
    expect(last.onIndexChange).not.toHaveBeenCalled();
  });

  it("leaves arrow keys and swipes on a video to the video", () => {
    const { dialog, onIndexChange } = open(1);
    const video = dialog.querySelector("video")!;

    key(video, "ArrowRight");
    swipe(video, 200, 100);

    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it.each([
    ["left", 200, 100, [[2]]],
    ["right", 100, 200, [[0]]],
    ["a short way", 200, 180, []],
  ])("handles a swipe %s", (_name, from, to, calls) => {
    const { dialog, onIndexChange } = open(1);

    swipe(dialog, from, to);

    expect(onIndexChange.mock.calls).toEqual(calls);
  });

  it("ignores a mostly vertical swipe", () => {
    const { dialog, onIndexChange } = open(1);

    swipe(dialog, 200, 100, 100, 400);

    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("shows a photo", () => {
    const { dialog } = open(0);
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example.com/a.webp");
  });

  it("shows a video with its poster, without autoplay", () => {
    const video = open(1).dialog.querySelector("video")!;

    expect(video.getAttribute("src")).toBe("https://cdn.example.com/clip");
    expect(video.getAttribute("poster")).toBe("https://cdn.example.com/poster.webp");
    expect(video.hasAttribute("autoplay")).toBe(false);
  });

  it("embeds a linked video", () => {
    const { dialog } = open(2);
    expect(dialog.querySelector("[data-embed-src]")?.getAttribute("data-embed-src")).toBe(
      "https://player.vimeo.com/video/1",
    );
  });

  it("closes from the button", () => {
    const { onClose } = open(0);
    fireEvent.click(button("Close"));
    expect(onClose).toHaveBeenCalled();
  });

  it("reports a close made by the browser, such as Escape", () => {
    const { dialog, onClose } = open(0);
    fireEvent(dialog, new Event("close"));
    expect(onClose).toHaveBeenCalled();
  });
});
