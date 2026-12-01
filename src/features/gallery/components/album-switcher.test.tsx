// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Suspense, use, useState, type ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlbumSwitcher } from "./album-switcher";

const push = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
// Stands in for the router: a plain click is a client navigation, which onNavigate can cancel.
vi.mock("next/link", () => ({
  default: ({
    onNavigate,
    scroll,
    ...props
  }: ComponentProps<"a"> & {
    onNavigate?: (event: { preventDefault: () => void }) => void;
    scroll?: boolean;
  }) => (
    <a
      {...props}
      data-scroll={String(scroll)}
      onClick={(event) => {
        event.preventDefault();
        onNavigate?.({ preventDefault: () => undefined });
      }}
    />
  ),
}));

const albums = [{ id: "a", name: "Alps", slug: "alps" }];

function Page({ wait, text }: { wait: Promise<void> | null; text: string }) {
  if (wait) use(wait);
  return <p>{text}</p>;
}

// The next page suspends until `arrive` is called, as a server navigation does.
function setup(selected: string | null = null) {
  let arrive: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => (arrive = resolve));
  function Harness() {
    const [next, setNext] = useState(false);
    push.mockImplementation(() => setNext(true));
    return (
      <Suspense>
        <AlbumSwitcher albums={albums} selected={next ? "alps" : selected}>
          <Page wait={next ? wait : null} text={next ? "Alps photos" : "Old photos"} />
        </AlbumSwitcher>
      </Suspense>
    );
  }
  render(<Harness />);
  return () => act(async () => arrive());
}

const link = (name: string) => screen.getByRole("link", { name });
const skeletons = () => document.querySelectorAll("[data-skeleton-tile]").length;

describe("AlbumSwitcher", () => {
  beforeEach(() => push.mockReset());
  afterEach(cleanup);

  it("shows a skeleton and moves the highlight while the next album loads", async () => {
    const arrive = setup();

    await act(async () => void fireEvent.click(link("Alps")));

    expect(push).toHaveBeenCalledWith("/gallery?album=alps", { scroll: false });
    expect(skeletons()).toBeGreaterThan(0);
    expect(screen.getByRole("status").textContent).toBe("Loading album");
    expect(screen.queryByText("Old photos")?.checkVisibility() ?? false).toBe(false);
    expect(link("Alps").getAttribute("aria-current")).toBe("page");
    expect(link("All").hasAttribute("aria-current")).toBe(false);

    await arrive();

    expect(skeletons()).toBe(0);
    expect(screen.getByText("Alps photos")).toBeTruthy();
  });

  it("does nothing when the current filter is picked again", () => {
    setup();

    fireEvent.click(link("All"));

    expect(push).not.toHaveBeenCalled();
    expect(skeletons()).toBe(0);
  });

  it("goes back to All by its plain address", async () => {
    setup("alps");

    await act(async () => void fireEvent.click(link("All")));

    expect(push).toHaveBeenCalledWith("/gallery", { scroll: false });
  });

  it("still shows the page when there are no albums", () => {
    render(
      <AlbumSwitcher albums={[]} selected={null}>
        <p>Photos</p>
      </AlbumSwitcher>,
    );

    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByText("Photos")).toBeTruthy();
  });
});
