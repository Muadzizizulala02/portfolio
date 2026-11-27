// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const setProjectStatus = vi.hoisted(() => vi.fn());
const deleteProject = vi.hoisted(() => vi.fn());
const push = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ setProjectStatus, deleteProject }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { ProjectStatusActions } from "./project-status-actions";

const ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";

async function click(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("ProjectStatusActions", () => {
  beforeEach(() => {
    setProjectStatus.mockReset().mockResolvedValue({ success: true, data: {} });
    deleteProject.mockReset().mockResolvedValue({ success: true, data: undefined });
    push.mockReset();
  });

  afterEach(cleanup);

  it("publishes a draft", async () => {
    render(<ProjectStatusActions id={ID} title="Site" status="draft" />);
    expect(screen.getByText("Draft")).toBeTruthy();
    await click("Publish");
    expect(setProjectStatus).toHaveBeenCalledWith(ID, "published");
    expect(screen.getByRole("status").textContent).toBe("Site is published.");
  });

  it("unpublishes a published project", async () => {
    render(<ProjectStatusActions id={ID} title="Site" status="published" />);
    expect(screen.getByText("Published")).toBeTruthy();
    await click("Unpublish");
    expect(setProjectStatus).toHaveBeenCalledWith(ID, "draft");
    expect(screen.getByRole("status").textContent).toBe("Site is now a draft.");
  });

  it("shows the server message when the status cannot change", async () => {
    setProjectStatus.mockResolvedValue({
      success: false,
      error: "Add a tagline before publishing",
    });
    render(<ProjectStatusActions id={ID} title="Site" status="draft" />);
    await click("Publish");
    expect(screen.getByRole("alert").textContent).toBe("Add a tagline before publishing");
  });

  it("asks for confirmation before deleting, then returns to the list", async () => {
    render(<ProjectStatusActions id={ID} title="Site" status="draft" />);
    await click("Delete project");
    expect(deleteProject).not.toHaveBeenCalled();
    await click("Confirm delete");
    expect(deleteProject).toHaveBeenCalledWith(ID);
    expect(push).toHaveBeenCalledWith("/admin/projects");
  });

  it("can back out of a delete", async () => {
    render(<ProjectStatusActions id={ID} title="Site" status="draft" />);
    await click("Delete project");
    await click("Keep project");
    expect(screen.getByRole("button", { name: "Delete project" })).toBeTruthy();
    expect(deleteProject).not.toHaveBeenCalled();
  });

  it("stays on the page and shows the error when delete fails", async () => {
    deleteProject.mockResolvedValue({
      success: false,
      error: "Something went wrong. Please try again.",
    });
    render(<ProjectStatusActions id={ID} title="Site" status="draft" />);
    await click("Delete project");
    await click("Confirm delete");
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
  });
});
