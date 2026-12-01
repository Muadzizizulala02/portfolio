// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FooterMascot } from "./footer-mascot";

function renderMascot() {
  render(<FooterMascot />);
  return screen.getByRole("button", { name: "Wake Gojo" });
}

const modeOf = (mascot: HTMLElement) => mascot.getAttribute("data-mode");
const flyingPurple = () => document.querySelector(".purple-orb");
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

function preferReducedMotion() {
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) => {
    const list = matchMedia(query);
    Object.defineProperty(list, "matches", { value: query.includes("reduced-motion") });
    return list;
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("FooterMascot", () => {
  it("starts out idle, as a native button the keyboard can reach", () => {
    const mascot = renderMascot();

    expect(mascot.getAttribute("type")).toBe("button");
    expect(modeOf(mascot)).toBe("idle");
    expect(flyingPurple()).toBeNull();
  });

  it("charges Purple, fires it, naps and starts over", () => {
    const mascot = renderMascot();
    const phases = [
      ["idle", 3000],
      ["charge", 1800],
      ["fire", 2500],
      ["nap", 6000],
    ] as const;

    for (const [phase, duration] of [...phases, ...phases]) {
      expect(modeOf(mascot)).toBe(phase);
      wait(duration - 1);
      expect(modeOf(mascot)).toBe(phase);
      wait(1);
    }
  });

  it("sends the orb across the footer only while firing", () => {
    renderMascot();

    wait(3000);
    expect(flyingPurple()).toBeNull();
    wait(1800);
    expect(flyingPurple()).toBeTruthy();
    wait(2500);
    expect(flyingPurple()).toBeNull();
  });

  it("wakes from a nap when activated, then goes back to idle", () => {
    const mascot = renderMascot();
    wait(3000);
    wait(1800);
    wait(2500);

    fireEvent.click(mascot);
    wait(1999);
    expect(modeOf(mascot)).toBe("awake");

    wait(1);
    expect(modeOf(mascot)).toBe("idle");
  });

  it("does not let a click or hover interrupt the move", () => {
    const mascot = renderMascot();
    wait(3000);

    fireEvent.click(mascot);
    expect(modeOf(mascot)).toBe("charge");

    wait(1800);
    fireEvent.pointerOver(mascot, { pointerType: "mouse" });
    expect(modeOf(mascot)).toBe("fire");
  });

  it("wakes when a mouse moves onto it", () => {
    const mascot = renderMascot();

    fireEvent.pointerOver(mascot, { pointerType: "mouse" });

    expect(modeOf(mascot)).toBe("awake");
  });

  it("stays awake while the mouse rests on it and changes back as soon as it leaves", () => {
    const mascot = renderMascot();

    fireEvent.pointerOver(mascot, { pointerType: "mouse" });
    wait(10000);
    expect(modeOf(mascot)).toBe("awake");

    fireEvent.pointerOut(mascot, { pointerType: "mouse" });
    expect(modeOf(mascot)).toBe("idle");
  });

  it("keeps a tap's two seconds when the finger lifts off", () => {
    const mascot = renderMascot();

    fireEvent.click(mascot);
    fireEvent.pointerOut(mascot, { pointerType: "touch" });

    expect(modeOf(mascot)).toBe("awake");
  });

  it("leaves touch to the tap, so scrolling past does not wake it", () => {
    const mascot = renderMascot();

    fireEvent.pointerOver(mascot, { pointerType: "touch" });

    expect(modeOf(mascot)).toBe("idle");
  });

  it("replays the reaction and restarts the two seconds when activated again", () => {
    const mascot = renderMascot();
    fireEvent.click(mascot);
    const firstDrawing = mascot.querySelector("svg");
    wait(1500);

    fireEvent.click(mascot);

    expect(mascot.querySelector("svg")).not.toBe(firstDrawing);
    wait(1500);
    expect(modeOf(mascot)).toBe("awake");
    wait(500);
    expect(modeOf(mascot)).toBe("idle");
  });

  it("stays asleep for visitors who prefer reduced motion, waking only when asked", () => {
    preferReducedMotion();
    const mascot = renderMascot();
    expect(modeOf(mascot)).toBe("nap");
    wait(60000);
    expect(modeOf(mascot)).toBe("nap");
    expect(flyingPurple()).toBeNull();

    fireEvent.click(mascot);
    expect(modeOf(mascot)).toBe("awake");

    wait(2000);
    expect(modeOf(mascot)).toBe("nap");
  });
});
