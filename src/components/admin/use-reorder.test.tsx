// @vitest-environment happy-dom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { fail, ok } from "@/lib/action-result";
import { applyOrder, useReorder } from "./use-reorder";

const items = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("applyOrder", () => {
  it("returns the items unchanged without an order", () => {
    expect(applyOrder(items, null)).toBe(items);
  });

  it("reorders when the order is a permutation of the items", () => {
    expect(applyOrder(items, ["c", "a", "b"]).map((i) => i.id)).toEqual(["c", "a", "b"]);
  });

  it.each([
    ["a missing id", ["c", "a"]],
    ["an unknown id", ["c", "a", "x"]],
    ["a duplicate id", ["a", "a", "b"]],
  ])("ignores an order with %s", (_label, order) => {
    expect(applyOrder(items, order)).toBe(items);
  });
});

describe("useReorder", () => {
  it("shows the new order immediately and saves the ids", async () => {
    const save = vi.fn().mockResolvedValue(ok(undefined));
    const { result } = renderHook(() => useReorder(items, save));

    await act(async () => result.current.onReorder([items[2]!, items[0]!, items[1]!]));

    expect(result.current.items.map((i) => i.id)).toEqual(["c", "a", "b"]);
    expect(save).toHaveBeenCalledWith(["c", "a", "b"]);
    expect(result.current.error).toBeNull();
  });

  it("reverts and reports the message when the save fails", async () => {
    const save = vi.fn().mockResolvedValue(fail("The list changed"));
    const { result } = renderHook(() => useReorder(items, save));

    await act(async () => result.current.onReorder([items[1]!, items[0]!, items[2]!]));

    expect(result.current.items).toBe(items);
    expect(result.current.error).toBe("The list changed");
  });

  it("reverts with a generic message when the save throws", async () => {
    const save = vi.fn().mockRejectedValue(new Error("network"));
    const { result } = renderHook(() => useReorder(items, save));

    await act(async () => result.current.onReorder([items[1]!, items[0]!, items[2]!]));

    expect(result.current.items).toBe(items);
    expect(result.current.error).toBe("Something went wrong. Please try again.");
  });

  it("saves in call order", async () => {
    const calls: string[][] = [];
    const save = vi.fn(async (ids: string[]) => {
      await Promise.resolve();
      calls.push(ids);
      return ok(undefined);
    });
    const { result } = renderHook(() => useReorder(items, save));

    await act(async () => {
      result.current.onReorder([items[1]!, items[0]!, items[2]!]);
      result.current.onReorder([items[2]!, items[1]!, items[0]!]);
    });

    expect(calls).toEqual([
      ["b", "a", "c"],
      ["c", "b", "a"],
    ]);
  });
});
