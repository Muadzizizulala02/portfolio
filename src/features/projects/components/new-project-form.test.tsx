// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createProject = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ createProject }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { NewProjectForm } from "./new-project-form";

const ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";

async function submit(title: string): Promise<void> {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
  });
}

describe("NewProjectForm", () => {
  beforeEach(() => {
    createProject.mockReset().mockResolvedValue({ success: true, data: { id: ID } });
    push.mockReset();
  });

  afterEach(cleanup);

  it("creates a draft from a title and opens its edit page", async () => {
    render(<NewProjectForm />);
    await submit("My project");
    expect(createProject).toHaveBeenCalledWith({ title: "My project", slug: "" });
    expect(push).toHaveBeenCalledWith(`/admin/projects/${ID}`);
  });

  it("only asks for a title at first", () => {
    render(<NewProjectForm />);
    expect(screen.queryByLabelText("Slug")).toBeNull();
  });

  it("shows a slug field when the title cannot produce one", async () => {
    createProject.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { slug: ["Enter a slug using a–z, 0–9 and hyphens"] },
    });
    render(<NewProjectForm />);
    await submit("日本語");
    expect(screen.getByLabelText("Slug").getAttribute("aria-invalid")).toBe("true");
    expect(push).not.toHaveBeenCalled();

    createProject.mockResolvedValue({ success: true, data: { id: ID } });
    fireEvent.change(screen.getByLabelText("Slug"), { target: { value: "nihongo" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
    });
    expect(createProject).toHaveBeenLastCalledWith({ title: "日本語", slug: "nihongo" });
    expect(push).toHaveBeenCalledWith(`/admin/projects/${ID}`);
  });

  it("shows a validation message and stays put", async () => {
    createProject.mockResolvedValue({
      success: false,
      error: "Title is required",
      fieldErrors: { title: ["Title is required"] },
    });
    render(<NewProjectForm />);
    await submit("");
    expect(screen.getAllByText("Title is required").length).toBeGreaterThan(0);
    expect(push).not.toHaveBeenCalled();
  });

  describe("slug hint", () => {
    const HINT = "The title has no letters or digits to build a slug from.";
    const FORMAT = "Enter a slug using a–z, 0–9 and hyphens";
    const failWith = (message: string) =>
      createProject.mockResolvedValue({
        success: false,
        error: "Check the highlighted fields",
        fieldErrors: { slug: [message] },
      });

    it("explains an empty slug when the title could not produce one", async () => {
      failWith(FORMAT);
      render(<NewProjectForm />);
      await submit("日本語");
      expect(screen.getByText(HINT)).toBeTruthy();
    });

    it("does not blame the title for a duplicate slug", async () => {
      failWith("Slug already in use");
      render(<NewProjectForm />);
      await submit("Same Title");
      expect(screen.getAllByText("Slug already in use").length).toBeGreaterThan(0);
      expect(screen.queryByText(HINT)).toBeNull();
    });

    it("does not blame the title for a malformed typed slug", async () => {
      failWith(FORMAT);
      render(<NewProjectForm />);
      await submit("日本語");
      fireEvent.change(screen.getByLabelText("Slug"), { target: { value: "Bad Slug" } });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Create draft" }));
      });
      expect(screen.queryByText(HINT)).toBeNull();
      expect(screen.getAllByText(FORMAT).length).toBeGreaterThan(0);
    });
  });
});
