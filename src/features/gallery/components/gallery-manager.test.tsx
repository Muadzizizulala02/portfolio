// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALLOWED_IMAGE_TYPES } from "@/features/media/schema";
import { toLocalDateValue } from "@/lib/date";
import type { GalleryView } from "../view";
import { GalleryManager } from "./gallery-manager";

const addFileToGallery = vi.hoisted(() => vi.fn());
const addGalleryLink = vi.hoisted(() => vi.fn());
const editGalleryItem = vi.hoisted(() => vi.fn());
const removeGalleryItem = vi.hoisted(() => vi.fn());

vi.mock("../add-file", () => ({ addFileToGallery }));
vi.mock("../actions", () => ({ addGalleryLink, editGalleryItem, removeGalleryItem }));

const item = (overrides: Partial<GalleryView> = {}): GalleryView => ({
  id: "g1",
  albumId: null,
  caption: "Sunset",
  date: "2026-11-30",
  alt: "Sunset",
  aspect: 1,
  thumbnail: { src: "https://cdn.example.com/a.webp" },
  content: { type: "photo", image: { src: "https://cdn.example.com/a.webp" } },
  ...overrides,
});

const named = (name: string) => new File(["x"], name);
const input = () => screen.getByLabelText<HTMLInputElement>("Add photos or videos");
const pick = (files: File[]) => fireEvent.change(input(), { target: { files } });
const dropArea = () => screen.getByRole("group", { name: "Upload area" });
const statusSays = (text: string) =>
  waitFor(() => expect(screen.getByText(text).getAttribute("role")).toBe("status"));

describe("GalleryManager", () => {
  beforeEach(() => {
    addFileToGallery.mockReset().mockResolvedValue(undefined);
    for (const action of [addGalleryLink, editGalleryItem, removeGalleryItem]) {
      action.mockReset().mockResolvedValue({ success: true, data: { id: "g1" } });
    }
  });

  afterEach(cleanup);

  describe("adding files", () => {
    it("accepts several photos and MP4 videos", () => {
      render(<GalleryManager items={[]} />);

      expect(input().multiple).toBe(true);
      expect(input().accept.split(",")).toEqual([...ALLOWED_IMAGE_TYPES, "video/mp4"]);
    });

    it("continues past failed files and names them", async () => {
      addFileToGallery
        .mockRejectedValueOnce(new Error("Unsupported image type"))
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error("Unsupported video type"));
      render(<GalleryManager items={[]} />);

      pick([named("a.heic"), named("b.png"), named("c.mov")]);

      await statusSays("Added 1 of 3.");
      const alert = screen.getByRole("alert").textContent;
      expect(alert).toContain("a.heic: Unsupported image type");
      expect(alert).toContain("c.mov: Unsupported video type");
      expect(addFileToGallery).toHaveBeenCalledTimes(3);
    });

    it("shows progress and ignores a drop while uploading", async () => {
      let release: () => void = () => undefined;
      addFileToGallery.mockReturnValueOnce(new Promise<void>((resolve) => (release = resolve)));
      render(<GalleryManager items={[]} />);

      fireEvent.drop(dropArea(), { dataTransfer: { files: [named("a.png"), named("b.png")] } });
      await statusSays("Uploading 1 of 2…");
      expect(input().disabled).toBe(true);
      fireEvent.drop(dropArea(), { dataTransfer: { files: [named("c.png")] } });
      release();

      await statusSays("Added 2 of 2.");
      expect(addFileToGallery).toHaveBeenCalledTimes(2);
    });

    it("stops the browser opening a dragged file", () => {
      render(<GalleryManager items={[]} />);

      expect(fireEvent.dragOver(dropArea())).toBe(false);
      expect(fireEvent.drop(dropArea(), { dataTransfer: { files: [] } })).toBe(false);
      expect(addFileToGallery).not.toHaveBeenCalled();
    });

    it("uses a generic message for an unexpected failure", async () => {
      addFileToGallery.mockRejectedValue("offline");
      render(<GalleryManager items={[]} />);

      pick([named("a.png")]);

      await statusSays("Added 0 of 1.");
      expect(screen.getByRole("alert").textContent).toMatch(/a\.png: .*try again/i);
    });
  });

  describe("adding a link", () => {
    const field = () => screen.getByLabelText<HTMLInputElement>("Video link");
    const submit = (url: string) => {
      fireEvent.change(field(), { target: { value: url } });
      fireEvent.click(screen.getByRole("button", { name: "Add video" }));
    };

    it("sends the link dated today and clears the field", async () => {
      render(<GalleryManager items={[]} />);

      submit("https://youtu.be/dQw4w9WgXcQ");

      await waitFor(() => expect(field().value).toBe(""));
      expect(addGalleryLink).toHaveBeenCalledWith({
        url: "https://youtu.be/dQw4w9WgXcQ",
        date: toLocalDateValue(new Date()),
      });
    });

    it("shows why a link was refused and keeps it", async () => {
      addGalleryLink.mockResolvedValue({
        success: false,
        error: "Use a YouTube, Vimeo or Loom link",
        fieldErrors: { url: ["Use a YouTube, Vimeo or Loom link"] },
      });
      render(<GalleryManager items={[]} />);

      submit("https://example.com");

      await waitFor(() => expect(field().getAttribute("aria-invalid")).toBe("true"));
      expect(field().value).toBe("https://example.com");
    });
  });

  describe("entries", () => {
    it("says so when there are none", () => {
      render(<GalleryManager items={[]} />);
      expect(screen.getByText("Nothing in the gallery yet.")).toBeTruthy();
    });

    it("edits the caption and date", async () => {
      render(<GalleryManager items={[item()]} />);

      fireEvent.click(screen.getByRole("button", { name: "Edit Sunset" }));
      fireEvent.change(screen.getByLabelText("Caption"), { target: { value: "Dawn" } });
      fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-01-02" } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));

      await statusSays("Saved.");
      expect(editGalleryItem).toHaveBeenCalledWith({
        id: "g1",
        caption: "Dawn",
        date: "2026-01-02",
      });
      expect(screen.queryByLabelText("Caption")).toBeNull();
    });

    it("cancels an edit without saving", () => {
      render(<GalleryManager items={[item()]} />);

      fireEvent.click(screen.getByRole("button", { name: "Edit Sunset" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

      expect(screen.queryByLabelText("Caption")).toBeNull();
      expect(editGalleryItem).not.toHaveBeenCalled();
    });

    it("deletes only after confirmation", async () => {
      render(<GalleryManager items={[item()]} />);

      fireEvent.click(screen.getByRole("button", { name: "Delete Sunset" }));
      expect(removeGalleryItem).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));

      await statusSays("Deleted Sunset.");
      expect(removeGalleryItem).toHaveBeenCalledWith("g1");
    });

    it("shows why a delete failed", async () => {
      removeGalleryItem.mockResolvedValue({
        success: false,
        error: "Could not delete the files. Please try again.",
      });
      render(<GalleryManager items={[item()]} />);

      fireEvent.click(screen.getByRole("button", { name: "Delete Sunset" }));
      fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));

      const entry = screen.getByRole("article", { name: "Sunset" });
      await waitFor(() =>
        expect(within(entry).getByRole("alert").textContent).toMatch(/could not delete/i),
      );
    });

    it("shows a placeholder when there is no thumbnail", () => {
      render(<GalleryManager items={[item({ thumbnail: null })]} />);

      expect(screen.getByRole("img", { name: "Sunset" }).tagName).not.toBe("IMG");
    });

    it("shows a placeholder when the thumbnail fails to load", () => {
      render(<GalleryManager items={[item()]} />);
      const image = screen.getByRole("img", { name: "Sunset" });
      expect(image.tagName).toBe("IMG");

      fireEvent.error(image);

      expect(screen.getByRole("img", { name: "Sunset" }).tagName).not.toBe("IMG");
    });
  });
});
