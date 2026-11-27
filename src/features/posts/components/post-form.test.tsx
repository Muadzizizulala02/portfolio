// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";
import type { PostEdit } from "../schema";

const updatePost = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ updatePost }));
vi.mock("@/components/admin/preview-markdown", () => ({
  previewMarkdown: vi.fn().mockResolvedValue(""),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: ({ onUploaded, label }: { onUploaded: (media: Media) => void; label?: string }) => (
    <button type="button" onClick={() => onUploaded(upload)}>
      {label}
    </button>
  ),
}));

import { PostForm } from "./post-form";

const POST_ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";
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
const upload = image("m-new");

const draft: PostEdit = {
  post: {
    id: POST_ID,
    slug: "hello",
    title: "Hello",
    excerpt: "Teaser",
    coverMediaId: null,
    body: "# Heading",
    status: "draft",
    publishedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
  cover: null,
};

const published: PostEdit = {
  post: { ...draft.post, status: "published", publishedAt: new Date("2024-03-09T23:30:00Z") },
  cover: image("m1"),
};

function renderForm(edit: PostEdit = draft) {
  return render(<PostForm edit={edit} publicBaseUrl="https://cdn.example.com" />);
}

async function save(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
  });
}

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

describe("PostForm", () => {
  beforeEach(() => {
    updatePost.mockReset().mockResolvedValue({ success: true, data: draft.post });
  });

  afterEach(cleanup);

  it("shows the stored values", () => {
    renderForm();
    expect(field("Title").value).toBe("Hello");
    expect(field("Slug").value).toBe("hello");
    expect(field("Excerpt").value).toBe("Teaser");
    expect(field("Body").value).toBe("# Heading");
    expect(screen.getByRole("region", { name: "Markdown preview" })).toBeTruthy();
  });

  it("hides the publish date until the post has one", () => {
    renderForm();
    expect(screen.queryByLabelText("Publish date")).toBeNull();
  });

  it("shows the publish date as a UTC calendar day in a date input", () => {
    renderForm(published);
    const date = field("Publish date");
    expect(date.type).toBe("date");
    expect(date.value).toBe("2024-03-09");
  });

  it("submits the edited values with the post id", async () => {
    renderForm();
    fireEvent.change(field("Title"), { target: { value: "Renamed" } });
    fireEvent.change(field("Excerpt"), { target: { value: "New teaser" } });
    fireEvent.click(screen.getByRole("button", { name: "Upload cover" }));
    await save();

    expect(updatePost).toHaveBeenCalledTimes(1);
    expect(updatePost).toHaveBeenCalledWith({
      id: POST_ID,
      title: "Renamed",
      slug: "hello",
      excerpt: "New teaser",
      body: "# Heading",
      coverMediaId: "m-new",
      publishedAt: "",
    });
  });

  it("submits an edited publish date and a removed cover", async () => {
    renderForm(published);
    fireEvent.change(field("Publish date"), { target: { value: "2023-12-25" } });
    fireEvent.click(screen.getByRole("button", { name: "Remove cover" }));
    await save();

    expect(updatePost).toHaveBeenCalledWith(
      expect.objectContaining({ publishedAt: "2023-12-25", coverMediaId: null }),
    );
  });

  it("announces the save and clears the message on the next edit", async () => {
    renderForm();
    await save();
    expect(screen.getByText("Post saved.")).toBeTruthy();
    fireEvent.change(field("Excerpt"), { target: { value: "More" } });
    expect(screen.queryByText("Post saved.")).toBeNull();
  });

  it("shows field errors beside the fields and in the summary", async () => {
    updatePost.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: {
        slug: ["Slug already in use"],
        coverMediaId: ["The selected cover was not found. Upload it again."],
      },
    });
    renderForm();
    await save();

    expect(field("Slug").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getAllByText("Slug already in use").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/The selected cover was not found/).length).toBeGreaterThan(0);
    expect(field("Title").value).toBe("Hello");
  });

  it("shows a date error on the publish date field", async () => {
    updatePost.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { publishedAt: ["Enter a valid publish date (YYYY-MM-DD)"] },
    });
    renderForm(published);
    await save();
    expect(field("Publish date").getAttribute("aria-invalid")).toBe("true");
  });

  it("shows a generic failure from a thrown action", async () => {
    updatePost.mockRejectedValue(new Error("boom"));
    renderForm();
    await save();
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
  });

  it("ignores a second submit while one is in flight", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    updatePost.mockReturnValue(new Promise((r) => (resolve = r)));
    const { container } = renderForm();
    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(updatePost).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ success: true, data: draft.post }));
  });
});
