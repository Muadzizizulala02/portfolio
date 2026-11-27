// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UnsavedChangesProvider } from "@/components/admin/unsaved-changes";
import type { Media } from "@/features/media/schema";
import type { PostEdit } from "../schema";

const updatePost = vi.hoisted(() => vi.fn());
const setPostStatus = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ updatePost, setPostStatus, deletePost: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/admin/preview-markdown", () => ({
  previewMarkdown: vi.fn().mockResolvedValue(""),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: () => null,
}));

import { PostForm } from "./post-form";
import { PostStatusActions } from "./post-status-actions";

const NOTE = "Save your changes before publishing.";

const edit = (status: "draft" | "published"): PostEdit => ({
  post: {
    id: "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22",
    slug: "hello",
    title: "Hello",
    excerpt: "Teaser",
    coverMediaId: null,
    body: "Body",
    status,
    publishedAt: status === "published" ? new Date("2024-03-09T12:00:00Z") : null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
  cover: null as Media | null,
});

function renderEditor(status: "draft" | "published" = "draft") {
  const { post, cover } = edit(status);
  return render(
    <UnsavedChangesProvider>
      <PostStatusActions id={post.id} title={post.title} status={status} />
      <PostForm edit={{ post, cover }} publicBaseUrl="https://cdn.example.com" />
    </UnsavedChangesProvider>,
  );
}

const statusButton = (name: "Publish" | "Unpublish") => screen.getByRole("button", { name });
const typeInto = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function save(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
  });
}

describe("publishing with unsaved edits", () => {
  beforeEach(() => {
    updatePost.mockReset().mockResolvedValue({ success: true, data: edit("draft").post });
    setPostStatus.mockReset().mockResolvedValue({ success: true, data: {} });
  });

  afterEach(cleanup);

  it("lets the Owner publish while the form is untouched", async () => {
    renderEditor();
    expect(statusButton("Publish").getAttribute("aria-disabled")).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
    await act(async () => {
      fireEvent.click(statusButton("Publish"));
    });
    expect(setPostStatus).toHaveBeenCalledTimes(1);
  });

  it("blocks Publish with a note once a field is edited, keeping focus on the button", async () => {
    renderEditor();
    typeInto("Excerpt", "A new teaser");

    const button = statusButton("Publish");
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(button.getAttribute("aria-describedby")).toBe(screen.getByText(NOTE).id);

    await act(async () => {
      fireEvent.click(button);
    });
    expect(setPostStatus).not.toHaveBeenCalled();
  });

  it("blocks Unpublish the same way", async () => {
    renderEditor("published");
    typeInto("Title", "Edited");
    expect(statusButton("Unpublish").getAttribute("aria-disabled")).toBe("true");
    await act(async () => {
      fireEvent.click(statusButton("Unpublish"));
    });
    expect(setPostStatus).not.toHaveBeenCalled();
  });

  it("enables Publish again after a successful save", async () => {
    renderEditor();
    typeInto("Excerpt", "A new teaser");
    await save();

    expect(statusButton("Publish").getAttribute("aria-disabled")).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
    await act(async () => {
      fireEvent.click(statusButton("Publish"));
    });
    expect(setPostStatus).toHaveBeenCalledTimes(1);
  });

  it("stays blocked when the save fails", async () => {
    updatePost.mockResolvedValue({ success: false, error: "Check the highlighted fields" });
    renderEditor();
    typeInto("Excerpt", "A new teaser");
    await save();
    expect(statusButton("Publish").getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it("stays blocked when the Owner keeps typing while a save is in flight", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    updatePost.mockReturnValue(new Promise((r) => (resolve = r)));
    renderEditor();
    typeInto("Excerpt", "First");
    await save();
    typeInto("Excerpt", "First, then more");
    await act(async () => resolve({ success: true, data: edit("draft").post }));

    expect(statusButton("Publish").getAttribute("aria-disabled")).toBe("true");
  });

  it("blocks Publish again on an edit after a save", async () => {
    renderEditor();
    typeInto("Excerpt", "One");
    await save();
    typeInto("Excerpt", "Two");
    expect(statusButton("Publish").getAttribute("aria-disabled")).toBe("true");
  });

  it("stays blocked when a second save fails after an earlier success", async () => {
    renderEditor();
    typeInto("Excerpt", "One");
    await save();
    expect(statusButton("Publish").getAttribute("aria-disabled")).toBeNull();

    updatePost.mockResolvedValue({ success: false, error: "Check the highlighted fields" });
    typeInto("Excerpt", "Two");
    await save();

    expect(statusButton("Publish").getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it("stays blocked while a second save is pending, until it succeeds", async () => {
    renderEditor();
    typeInto("Excerpt", "One");
    await save();

    let resolve: (value: unknown) => void = () => undefined;
    updatePost.mockReturnValue(new Promise((r) => (resolve = r)));
    typeInto("Excerpt", "Two");
    await save();

    expect(statusButton("Publish").getAttribute("aria-disabled")).toBe("true");
    expect(screen.queryByText("Post saved.")).toBeNull();

    await act(async () => resolve({ success: true, data: edit("draft").post }));
    expect(statusButton("Publish").getAttribute("aria-disabled")).toBeNull();
    expect(screen.getByText("Post saved.")).toBeTruthy();
  });
});
