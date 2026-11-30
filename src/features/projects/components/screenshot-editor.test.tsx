// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";
import type { ProjectEdit } from "../schema";

let nextUploads: Media[];

vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: ({ onUploaded, label }: { onUploaded: (media: Media) => void; label?: string }) => (
    <button type="button" onClick={() => nextUploads.forEach(onUploaded)}>
      {label}
    </button>
  ),
}));

import { ScreenshotEditor } from "./screenshot-editor";

const image = (id: string): Media => ({
  id,
  kind: "image",
  key: "k",
  contentType: "image/png",
  bytes: 1,
  width: 10,
  height: 10,
  alt: "",
  variantWidths: [320],
  createdAt: new Date(0),
  finalizedAt: new Date(0),
});

const initial: ProjectEdit["screenshots"] = [
  { id: "row-1", media: image("m1"), caption: "Home" },
  { id: "row-2", media: image("m2"), caption: "Settings" },
];

function renderEditor(props: Partial<Parameters<typeof ScreenshotEditor>[0]> = {}) {
  return render(
    <ScreenshotEditor initial={initial} publicBaseUrl="https://cdn.example.com" {...props} />,
  );
}

function submitted(container: HTMLElement): { mediaIds: string[]; captions: string[] } {
  const form = document.createElement("form");
  form.append(
    ...Array.from(container.querySelectorAll("input")).map((node) => node.cloneNode(true)),
  );
  const data = new FormData(form);
  return {
    mediaIds: data.getAll("screenshotMediaId") as string[],
    captions: data.getAll("screenshotCaption") as string[],
  };
}

afterEach(cleanup);

describe("ScreenshotEditor", () => {
  it("submits the media ids and captions in list order", () => {
    const { container } = renderEditor();
    expect(submitted(container)).toEqual({
      mediaIds: ["m1", "m2"],
      captions: ["Home", "Settings"],
    });
  });

  it("edits a caption", () => {
    const onEdit = vi.fn();
    const { container } = renderEditor({ onEdit });
    fireEvent.change(screen.getByLabelText("Caption for screenshot 1"), {
      target: { value: "Landing" },
    });
    expect(submitted(container).captions).toEqual(["Landing", "Settings"]);
    expect(onEdit).toHaveBeenCalled();
  });

  it("moves a screenshot with its caption", () => {
    const onEdit = vi.fn();
    const { container } = renderEditor({ onEdit });
    fireEvent.click(screen.getByRole("button", { name: "Move screenshot 1 down" }));
    expect(submitted(container)).toEqual({
      mediaIds: ["m2", "m1"],
      captions: ["Settings", "Home"],
    });
    expect(onEdit).toHaveBeenCalled();
  });

  it("removes a screenshot", () => {
    const { container } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Remove screenshot 1" }));
    expect(submitted(container).mediaIds).toEqual(["m2"]);
  });

  it("adds an uploaded screenshot at the end", () => {
    nextUploads = [image("m3")];
    const { container } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Upload screenshots" }));
    expect(submitted(container)).toEqual({
      mediaIds: ["m1", "m2", "m3"],
      captions: ["Home", "Settings", ""],
    });
  });

  it("keeps every screenshot when several uploads finish in a row", () => {
    nextUploads = [image("m3"), image("m4")];
    const { container } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Upload screenshots" }));
    expect(submitted(container).mediaIds).toEqual(["m1", "m2", "m3", "m4"]);
  });

  it("does not add the same upload twice", () => {
    nextUploads = [image("m1")];
    const { container } = renderEditor();
    fireEvent.click(screen.getByRole("button", { name: "Upload screenshots" }));
    expect(submitted(container).mediaIds).toEqual(["m1", "m2"]);
  });

  it("stops offering uploads at 12 screenshots", () => {
    const twelve = Array.from({ length: 12 }, (_, i) => ({
      id: `r${i}`,
      media: image(`m${i}`),
      caption: `Shot ${i}`,
    }));
    renderEditor({ initial: twelve });
    expect(screen.queryByRole("button", { name: "Upload screenshots" })).toBeNull();
    expect(screen.getByText("12 of 12 screenshots. Remove one to add another.")).toBeTruthy();
  });

  it("shows an empty state", () => {
    renderEditor({ initial: [] });
    expect(screen.getByText("No screenshots yet")).toBeTruthy();
  });

  it("shows row errors beside their row until the list changes", () => {
    const errors = {
      "screenshots.1.mediaId": ["The selected screenshot was not found. Upload it again."],
      screenshots: ["Add at most 12 screenshots"],
    };
    renderEditor({ errors });
    const rows = screen
      .getAllByRole("listitem")
      .filter((item) => item.querySelector("textarea, input[type=text]"));
    expect(within(rows[1]!).getByRole("alert").textContent).toContain("was not found");
    expect(within(rows[0]!).queryByRole("alert")).toBeNull();
    expect(screen.getByText("Add at most 12 screenshots")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Move screenshot 1 down" }));
    expect(screen.queryByText(/was not found/)).toBeNull();
  });
});
