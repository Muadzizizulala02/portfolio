// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createPost = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ createPost }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { NewPostForm } from "./new-post-form";

const ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";
const FORMAT = "Enter a slug using a–z, 0–9 and hyphens";
const HINT = "The title has no letters or digits to build a slug from.";

async function submit(title: string): Promise<void> {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
  });
}

const failWith = (message: string) =>
  createPost.mockResolvedValue({
    success: false,
    error: "Check the highlighted fields",
    fieldErrors: { slug: [message] },
  });

describe("NewPostForm", () => {
  beforeEach(() => {
    createPost.mockReset().mockResolvedValue({ success: true, data: { id: ID } });
    push.mockReset();
  });

  afterEach(cleanup);

  it("creates a draft from a title and opens its edit page", async () => {
    render(<NewPostForm />);
    await submit("My post");
    expect(createPost).toHaveBeenCalledWith({ title: "My post", slug: "" });
    expect(push).toHaveBeenCalledWith(`/admin/posts/${ID}`);
  });

  it("only asks for a title at first", () => {
    render(<NewPostForm />);
    expect(screen.queryByLabelText("Slug")).toBeNull();
  });

  it("shows a slug field with a hint when the title cannot produce one", async () => {
    failWith(FORMAT);
    render(<NewPostForm />);
    await submit("日本語");
    expect(screen.getByLabelText("Slug").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText(HINT)).toBeTruthy();
    expect(push).not.toHaveBeenCalled();

    createPost.mockResolvedValue({ success: true, data: { id: ID } });
    fireEvent.change(screen.getByLabelText("Slug"), { target: { value: "nihongo" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
    });
    expect(createPost).toHaveBeenLastCalledWith({ title: "日本語", slug: "nihongo" });
    expect(push).toHaveBeenCalledWith(`/admin/posts/${ID}`);
  });

  it("does not blame the title for a duplicate slug", async () => {
    failWith("Slug already in use");
    render(<NewPostForm />);
    await submit("Same Title");
    expect(screen.getAllByText("Slug already in use").length).toBeGreaterThan(0);
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it("shows a validation message and stays put", async () => {
    createPost.mockResolvedValue({
      success: false,
      error: "Title is required",
      fieldErrors: { title: ["Title is required"] },
    });
    render(<NewPostForm />);
    await submit("");
    expect(screen.getAllByText("Title is required").length).toBeGreaterThan(0);
    expect(push).not.toHaveBeenCalled();
  });
});
