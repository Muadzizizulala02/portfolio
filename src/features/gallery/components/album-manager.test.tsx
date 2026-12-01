// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlbumManager } from "./album-manager";

const createAlbum = vi.hoisted(() => vi.fn());
const renameAlbum = vi.hoisted(() => vi.fn());
const deleteAlbum = vi.hoisted(() => vi.fn());
const reorderAlbums = vi.hoisted(() => vi.fn());

vi.mock("../album-actions", () => ({ createAlbum, renameAlbum, deleteAlbum, reorderAlbums }));

const albums = [
  { id: "a", name: "A", slug: "a" },
  { id: "b", name: "B", slug: "b" },
];

const onNotice = vi.fn();
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const noticed = (message: string) => waitFor(() => expect(onNotice).toHaveBeenCalledWith(message));

describe("AlbumManager", () => {
  beforeEach(() => {
    onNotice.mockReset();
    for (const action of [createAlbum, renameAlbum, deleteAlbum, reorderAlbums]) {
      action.mockReset().mockResolvedValue({ success: true, data: undefined });
    }
  });

  afterEach(cleanup);

  const show = (list = albums) => render(<AlbumManager albums={list} onNotice={onNotice} />);

  it("says so when there are none", () => {
    show([]);
    expect(screen.getByText("No albums yet.")).toBeTruthy();
  });

  it("adds an album and clears the field", async () => {
    show();

    type("New album name", "Japan");
    click("Add album");

    await noticed("Album added.");
    expect(createAlbum).toHaveBeenCalledWith({ name: "Japan" });
    expect(field("New album name").value).toBe("");
  });

  it("shows why a name was refused", async () => {
    createAlbum.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { name: ["An album with this name already exists"] },
    });
    show();

    type("New album name", "A");
    click("Add album");

    await waitFor(() => expect(field("New album name").getAttribute("aria-invalid")).toBe("true"));
    expect(screen.getAllByText(/already exists/).length).toBeGreaterThan(0);
    expect(onNotice).not.toHaveBeenCalled();
  });

  it("renames an album", async () => {
    show();

    click("Edit A");
    type("Album name", "Alps");
    click("Save");

    await noticed("Saved Alps.");
    expect(renameAlbum).toHaveBeenCalledWith({ id: "a", name: "Alps" });
    expect(screen.queryByLabelText("Album name")).toBeNull();
  });

  it("cancels a rename", () => {
    show();

    click("Edit A");
    click("Cancel");

    expect(screen.queryByLabelText("Album name")).toBeNull();
    expect(renameAlbum).not.toHaveBeenCalled();
  });

  it("deletes only after confirmation", async () => {
    show();

    click("Delete A");
    expect(deleteAlbum).not.toHaveBeenCalled();
    click("Confirm delete");

    await noticed("Deleted A.");
    expect(deleteAlbum).toHaveBeenCalledWith("a");
  });

  it("reorders with the move buttons", async () => {
    show();

    click("Move B up");

    await waitFor(() => expect(reorderAlbums).toHaveBeenCalledWith(["b", "a"]));
  });

  it("restores the order and says why when saving it fails", async () => {
    reorderAlbums.mockResolvedValue({ success: false, error: "The list changed." });
    show();

    click("Move B up");

    expect((await screen.findByRole("alert")).textContent).toBe("The list changed.");
    expect(screen.getAllByRole("listitem")[0]!.textContent).toContain("A");
  });
});
