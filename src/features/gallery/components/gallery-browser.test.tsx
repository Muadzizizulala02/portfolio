// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { galleryView } from "@tests/gallery-fixtures";
import { GalleryBrowser } from "./gallery-browser";

const views = (from: number, count: number) =>
  Array.from({ length: count }, (_, index) =>
    galleryView({ id: `g${from + index}`, alt: `Item ${from + index}` }),
  );

const fetchMock = vi.fn();
const answer = (items: ReturnType<typeof views>, hasMore: boolean) => ({
  ok: true,
  json: async () => ({ success: true, data: { items, hasMore } }),
});

const loadMore = () => screen.getByRole<HTMLButtonElement>("button", { name: "Load more" });
const tiles = () => screen.getAllByRole("button", { name: /^Item / });

describe("GalleryBrowser", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("offers no more when everything is shown", () => {
    render(<GalleryBrowser album={null} initialItems={views(0, 2)} initialHasMore={false} />);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("appends the next page and stops at the end", async () => {
    fetchMock.mockResolvedValue(answer(views(24, 2), false));
    render(<GalleryBrowser album={null} initialItems={views(0, 24)} initialHasMore />);

    fireEvent.click(loadMore());

    await waitFor(() => expect(tiles()).toHaveLength(26));
    expect(fetchMock).toHaveBeenCalledWith("/api/gallery?offset=24");
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("is disabled while loading", async () => {
    fetchMock.mockReturnValue(new Promise(() => undefined));
    render(<GalleryBrowser album={null} initialItems={views(0, 24)} initialHasMore />);

    fireEvent.click(loadMore());

    const pending = await screen.findByRole<HTMLButtonElement>("button", { name: "Loading…" });
    expect(pending.disabled).toBe(true);
  });

  it("skips items already shown and still moves on", async () => {
    // Items added since the first page push shown ones into the next.
    fetchMock.mockResolvedValue(answer(views(23, 24), true));
    render(<GalleryBrowser album={null} initialItems={views(0, 24)} initialHasMore />);

    fireEvent.click(loadMore());
    await waitFor(() => expect(tiles()).toHaveLength(47));
    expect(screen.getAllByRole("button", { name: "Item 23" })).toHaveLength(1);

    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith("/api/gallery?offset=48"));
  });

  it.each([
    ["the request fails", () => Promise.reject(new Error("offline"))],
    ["the server reports an error", async () => ({ json: async () => ({ success: false }) })],
  ])("lets the Visitor retry when %s", async (_name, respond) => {
    fetchMock.mockImplementationOnce(respond).mockResolvedValue(answer(views(24, 1), false));
    render(<GalleryBrowser album={null} initialItems={views(0, 24)} initialHasMore />);

    fireEvent.click(loadMore());
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Could not load more. Please try again.");

    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    await waitFor(() => expect(tiles()).toHaveLength(25));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("opens the viewer on a tile and removes it on close", async () => {
    render(<GalleryBrowser album={null} initialItems={views(0, 2)} initialHasMore={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Item 1" }));
    const dialog = screen.getByRole("dialog", { name: "Gallery viewer" });
    expect(dialog.querySelector("img")?.getAttribute("alt")).toBe("Item 1");
    fireEvent.click(screen.getByRole("button", { name: "Previous item" }));
    expect(dialog.querySelector("img")?.getAttribute("alt")).toBe("Item 0");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("asks for more of the same album", async () => {
    fetchMock.mockResolvedValue(answer(views(24, 1), false));
    render(<GalleryBrowser album="japan-2026" initialItems={views(0, 24)} initialHasMore />);

    fireEvent.click(loadMore());

    await waitFor(() => expect(tiles()).toHaveLength(25));
    expect(fetchMock).toHaveBeenCalledWith("/api/gallery?offset=24&album=japan-2026");
  });

  it("starts fresh when the filter changes", async () => {
    fetchMock.mockResolvedValue(answer([], false));
    const view = render(
      <GalleryBrowser key="all" album={null} initialItems={views(0, 24)} initialHasMore />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Item 1" }));

    view.rerender(
      <GalleryBrowser key="alps" album="alps" initialItems={views(100, 2)} initialHasMore />,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tiles().map((tile) => tile.getAttribute("aria-label"))).toEqual([
      "Item 100",
      "Item 101",
    ]);
    fireEvent.click(loadMore());
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/gallery?offset=2&album=alps"));
  });

  it("shows skeleton tiles while the next batch loads", async () => {
    let release: (value: unknown) => void = () => undefined;
    fetchMock.mockReturnValue(new Promise((resolve) => (release = resolve)));
    render(<GalleryBrowser album={null} initialItems={views(0, 24)} initialHasMore />);
    const skeletons = () => document.querySelectorAll("[data-skeleton-tile]").length;
    expect(skeletons()).toBe(0);

    fireEvent.click(loadMore());

    await waitFor(() => expect(skeletons()).toBe(6));
    release(answer(views(24, 1), false));
    await waitFor(() => expect(tiles()).toHaveLength(25));
    expect(skeletons()).toBe(0);
  });
});
