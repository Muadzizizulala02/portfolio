// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SortableList } from "./sortable-list";

type Item = { id: string; name: string };

const items: Item[] = [
  { id: "a", name: "Alpha" },
  { id: "b", name: "Beta" },
  { id: "c", name: "Gamma" },
];

afterEach(cleanup);

function setup(onReorder = vi.fn()) {
  render(
    <SortableList
      label="Items"
      items={items}
      itemLabel={(item) => item.name}
      renderItem={(item) => <span>{item.name}</span>}
      onReorder={onReorder}
    />,
  );
  return onReorder;
}

describe("SortableList", () => {
  it("renders a labelled list with every item", () => {
    setup();
    const list = screen.getByRole("list", { name: "Items" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText("Beta")).toBeTruthy();
  });

  it("moves an item down with an accessible button and does not mutate the input", () => {
    const onReorder = setup();
    fireEvent.click(screen.getByRole("button", { name: "Move Alpha down" }));
    expect(onReorder).toHaveBeenCalledTimes(1);
    expect((onReorder.mock.calls[0]?.[0] as Item[]).map((item) => item.id)).toEqual([
      "b",
      "a",
      "c",
    ]);
    expect(items.map((item) => item.id)).toEqual(["a", "b", "c"]);
  });

  it("moves an item up", () => {
    const onReorder = setup();
    fireEvent.click(screen.getByRole("button", { name: "Move Gamma up" }));
    expect((onReorder.mock.calls[0]?.[0] as Item[]).map((item) => item.id)).toEqual([
      "a",
      "c",
      "b",
    ]);
  });

  it("marks the first up button and last down button unavailable and ignores them", () => {
    const onReorder = setup();
    const first = screen.getByRole("button", { name: "Move Alpha up" });
    const last = screen.getByRole("button", { name: "Move Gamma down" });
    expect(first.getAttribute("aria-disabled")).toBe("true");
    expect(last.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(first);
    fireEvent.click(last);
    expect(onReorder).not.toHaveBeenCalled();
  });

  it("announces the new position in a live region", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Move Alpha down" }));
    expect(screen.getByRole("status").textContent).toBe("Alpha moved to position 2 of 3");
  });

  it("falls back to a numbered label", () => {
    render(
      <SortableList items={items} renderItem={(item) => item.name} onReorder={() => undefined} />,
    );
    expect(screen.getByRole("button", { name: "Move item 1 down" })).toBeTruthy();
  });
});
