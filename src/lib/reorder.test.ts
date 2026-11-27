import { describe, expect, it } from "vitest";
import { reorder } from "./reorder";

const items = (ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: readonly { id: string }[]) => list.map((item) => item.id);

describe("reorder", () => {
  it("moves an item forward", () => {
    expect(ids(reorder(items(["a", "b", "c"]), 0, 2))).toEqual(["b", "c", "a"]);
  });

  it("moves an item backward", () => {
    expect(ids(reorder(items(["a", "b", "c"]), 2, 0))).toEqual(["c", "a", "b"]);
  });

  it("returns an equal copy when the indexes match", () => {
    const input = items(["a", "b"]);
    const result = reorder(input, 1, 1);
    expect(ids(result)).toEqual(["a", "b"]);
    expect(result).not.toBe(input);
  });

  it("returns an unchanged copy for out-of-range indexes", () => {
    const input = items(["a", "b"]);
    expect(ids(reorder(input, -1, 1))).toEqual(["a", "b"]);
    expect(ids(reorder(input, 0, 2))).toEqual(["a", "b"]);
    expect(ids(reorder(input, 5, 0))).toEqual(["a", "b"]);
    expect(ids(reorder(input, 0.5, 1))).toEqual(["a", "b"]);
  });

  it("does not mutate the input array", () => {
    const input = Object.freeze(items(["a", "b", "c"]));
    const result = reorder(input, 0, 2);
    expect(ids(input)).toEqual(["a", "b", "c"]);
    expect(result).not.toBe(input);
  });
});
