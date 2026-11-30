// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Carousel } from "./carousel";

const SLIDE_WIDTH = 600;

function renderCarousel(count = 3) {
  render(
    <Carousel label="Screenshots">
      {Array.from({ length: count }, (_, index) => (
        <p key={index}>Slide {index + 1}</p>
      ))}
    </Carousel>,
  );
  const track = screen.getByRole("list", { name: "Screenshots" });
  Object.defineProperty(track, "clientWidth", { value: SLIDE_WIDTH });
  const scrollBy = vi.fn();
  track.scrollBy = scrollBy;
  return { track, scrollBy };
}

function scrollTo(track: HTMLElement, slide: number): void {
  track.scrollLeft = slide * SLIDE_WIDTH;
  fireEvent.scroll(track);
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

afterEach(cleanup);

describe("Carousel", () => {
  it("lays every child out as a slide in a swipeable, keyboard-scrollable track", () => {
    const { track } = renderCarousel();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(track.getAttribute("tabindex")).toBe("0");
    expect(track.className).toContain("snap-x");
    expect(track.className).toContain("overflow-x-auto");
  });

  it("moves one slide per button press", () => {
    const { track, scrollBy } = renderCarousel();
    fireEvent.click(button("Next slide"));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: SLIDE_WIDTH });
    scrollTo(track, 1);
    fireEvent.click(button("Previous slide"));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -SLIDE_WIDTH });
  });

  it("tracks the position after a swipe and stops at both ends", () => {
    const { track } = renderCarousel();
    expect(screen.getByText("1 / 3")).toBeTruthy();
    expect(button("Previous slide").disabled).toBe(true);

    scrollTo(track, 2);

    expect(screen.getByText("3 / 3")).toBeTruthy();
    expect(button("Next slide").disabled).toBe(true);
    expect(button("Previous slide").disabled).toBe(false);
  });

  it("shows no controls for a single slide", () => {
    renderCarousel(1);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
