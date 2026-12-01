import { describe, expect, it } from "vitest";
import { layoutMasonry } from "./masonry";

const columnsOf = (aspects: number[], count: number) =>
  layoutMasonry(aspects, count).slots.map((slot) => slot.column);

describe("layoutMasonry", () => {
  it("fills left to right, then under the shortest column", () => {
    const { slots, columns } = layoutMasonry([1, 1, 1], 2);

    expect(slots.map((slot) => slot.column)).toEqual([0, 1, 0]);
    expect(slots[2]).toEqual({ column: 0, above: 1, row: 1 });
    expect(columns).toEqual([
      { height: 2, count: 2 },
      { height: 1, count: 1 },
    ]);
  });

  it("keeps adding to a short column until it catches up", () => {
    expect(columnsOf([2, 0.5, 0.5, 0.5], 2)).toEqual([0, 1, 1, 1]);
  });

  it("handles no items", () => {
    expect(layoutMasonry([], 3)).toEqual({
      slots: [],
      columns: [
        { height: 0, count: 0 },
        { height: 0, count: 0 },
        { height: 0, count: 0 },
      ],
    });
  });

  it("does not move earlier items when more are appended", () => {
    const first = [1.5, 0.75, 1];
    const before = layoutMasonry(first, 2).slots;

    expect(layoutMasonry([...first, 0.5, 2], 2).slots.slice(0, 3)).toEqual(before);
  });
});
