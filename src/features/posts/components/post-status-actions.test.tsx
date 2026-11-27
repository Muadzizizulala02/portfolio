// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setPostStatus = vi.hoisted(() => vi.fn());
const deletePost = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ setPostStatus, deletePost }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { PostStatusActions } from "./post-status-actions";

const ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";

async function click(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("PostStatusActions", () => {
  beforeEach(() => {
    setPostStatus.mockReset().mockResolvedValue({ success: true, data: {} });
    deletePost.mockReset().mockResolvedValue({ success: true, data: undefined });
    push.mockReset();
  });

  afterEach(cleanup);

  it("publishes a draft", async () => {
    render(<PostStatusActions id={ID} title="Hello" status="draft" />);
    expect(screen.getByText("Draft")).toBeTruthy();
    await click("Publish");
    expect(setPostStatus).toHaveBeenCalledWith(ID, "published");
    expect(screen.getByRole("status").textContent).toBe("Hello is published.");
  });

  it("unpublishes a published post", async () => {
    render(<PostStatusActions id={ID} title="Hello" status="published" />);
    expect(screen.getByText("Published")).toBeTruthy();
    await click("Unpublish");
    expect(setPostStatus).toHaveBeenCalledWith(ID, "draft");
    expect(screen.getByRole("status").textContent).toBe("Hello is now a draft.");
  });

  it("shows the server message naming what is missing", async () => {
    setPostStatus.mockResolvedValue({
      success: false,
      error: "Add an excerpt and a body before publishing",
    });
    render(<PostStatusActions id={ID} title="Hello" status="draft" />);
    await click("Publish");
    expect(screen.getByRole("alert").textContent).toBe(
      "Add an excerpt and a body before publishing",
    );
  });

  it("asks for confirmation before deleting, then returns to the list", async () => {
    render(<PostStatusActions id={ID} title="Hello" status="draft" />);
    await click("Delete post");
    expect(deletePost).not.toHaveBeenCalled();
    await click("Confirm delete");
    expect(deletePost).toHaveBeenCalledWith(ID);
    expect(push).toHaveBeenCalledWith("/admin/posts");
  });

  it("can back out of a delete", async () => {
    render(<PostStatusActions id={ID} title="Hello" status="draft" />);
    await click("Delete post");
    await click("Keep post");
    expect(screen.getByRole("button", { name: "Delete post" })).toBeTruthy();
    expect(deletePost).not.toHaveBeenCalled();
  });

  it("stays on the page and shows the error when delete fails", async () => {
    deletePost.mockResolvedValue({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    render(<PostStatusActions id={ID} title="Hello" status="draft" />);
    await click("Delete post");
    await click("Confirm delete");
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
  });
});
