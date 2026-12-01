// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AlbumFilter } from "./album-filter";

const albums = [
  { id: "z", name: "Zoo", slug: "zoo" },
  { id: "a", name: "Alps 2026", slug: "alps-2026" },
];

const links = () => within(screen.getByRole("navigation", { name: "Albums" })).getAllByRole("link");
const current = () =>
  links()
    .filter((link) => link.getAttribute("aria-current") === "page")
    .map((link) => link.textContent);

afterEach(cleanup);

describe("AlbumFilter", () => {
  it("is hidden when there are no albums to show", () => {
    render(<AlbumFilter albums={[]} selected={null} />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("links to All, then each album in order", () => {
    render(<AlbumFilter albums={albums} selected={null} />);

    expect(links().map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["All", "/gallery"],
      ["Zoo", "/gallery?album=zoo"],
      ["Alps 2026", "/gallery?album=alps-2026"],
    ]);
  });

  it.each([
    [null, "All"],
    ["alps-2026", "Alps 2026"],
  ])("marks the selection %s", (selected, name) => {
    render(<AlbumFilter albums={albums} selected={selected} />);
    expect(current()).toEqual([name]);
  });
});
