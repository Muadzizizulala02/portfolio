// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createCategory = vi.hoisted(() => vi.fn());
const renameCategory = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ createCategory, renameCategory }));

import { CategoryForm } from "./category-form";

async function submit(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("CategoryForm", () => {
  beforeEach(() => {
    createCategory.mockReset().mockResolvedValue({ success: true, data: {} });
    renameCategory.mockReset().mockResolvedValue({ success: true, data: {} });
  });

  afterEach(cleanup);

  it("creates a category from the typed name", async () => {
    const onSaved = vi.fn();
    render(<CategoryForm onSaved={onSaved} />);
    fireEvent.change(screen.getByLabelText("New category name"), { target: { value: "Tools" } });
    await submit("Add category");

    expect(createCategory).toHaveBeenCalledWith({ id: undefined, name: "Tools" });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("renames an existing category and can be cancelled", async () => {
    const onCancel = vi.fn();
    render(<CategoryForm category={{ id: "c1", name: "Old", position: 0 }} onCancel={onCancel} />);
    expect(screen.getByLabelText<HTMLInputElement>("Category name").value).toBe("Old");
    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "New" } });
    await submit("Save category");

    expect(renameCategory).toHaveBeenCalledWith({ id: "c1", name: "New" });
    expect(createCategory).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("shows the duplicate-name error on the name field", async () => {
    createCategory.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { name: ["A category with this name already exists"] },
    });
    render(<CategoryForm />);
    fireEvent.change(screen.getByLabelText("New category name"), { target: { value: "Tools" } });
    await submit("Add category");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Name: A category with this name already exists");
    const input = screen.getByLabelText<HTMLInputElement>("New category name");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("Tools");
  });
});
