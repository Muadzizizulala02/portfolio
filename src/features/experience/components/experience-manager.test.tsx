// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Experience } from "../schema";

const deleteExperience = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({
  createExperience: vi.fn().mockResolvedValue({ success: true, data: {} }),
  updateExperience: vi.fn().mockResolvedValue({ success: true, data: {} }),
  deleteExperience,
}));
vi.mock("@/components/admin/preview-markdown", () => ({
  previewMarkdown: vi.fn().mockResolvedValue(""),
}));
vi.mock("@/features/media/components/media-upload", () => ({ MediaUpload: () => null }));

import { ExperienceManager } from "./experience-manager";

const entry = (id: string, company: string, endDate: string | null): Experience => ({
  id,
  company,
  companyUrl: null,
  logoMediaId: null,
  role: "Engineer",
  startDate: "2020-01-01",
  endDate,
  description: "",
});

const experiences = [entry("1", "Acme", null), entry("2", "Globex", "2021-06-01")];

function renderManager(list: readonly Experience[] = experiences) {
  return render(
    <ExperienceManager experiences={list} logos={{}} publicBaseUrl="https://cdn.example.com" />,
  );
}

describe("ExperienceManager", () => {
  beforeEach(() => {
    deleteExperience.mockReset().mockResolvedValue({ success: true, data: undefined });
  });

  afterEach(cleanup);

  it("lists entries with their dates, showing present for a current role", () => {
    renderManager();
    expect(
      within(screen.getByRole("article", { name: "Engineer at Acme" })).getByText(/to present/),
    ).toBeTruthy();
    expect(screen.getByText("2020-01-01 to 2021-06-01")).toBeTruthy();
  });

  it("says when there is no experience yet", () => {
    renderManager([]);
    expect(screen.getByText("No experience yet")).toBeTruthy();
  });

  it("deletes an entry and announces it", async () => {
    renderManager();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete Engineer at Acme" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    });
    expect(deleteExperience).toHaveBeenCalledWith("1");
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("Deleted Engineer at Acme."),
    );
  });

  it("shows the server message when a delete fails", async () => {
    deleteExperience.mockResolvedValue({ success: false, error: "Something went wrong." });
    renderManager();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete Engineer at Acme" }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    });
    const article = screen.getByRole("article", { name: "Engineer at Acme" });
    expect((await within(article).findByRole("alert")).textContent).toBe("Something went wrong.");
  });

  it("opens an entry for editing and closes it on cancel", () => {
    renderManager();
    fireEvent.click(screen.getByRole("button", { name: "Edit Engineer at Globex" }));
    expect(screen.getByRole("button", { name: "Save experience" })).toBeTruthy();

    const form = screen.getByRole("button", { name: "Save experience" }).closest("form")!;
    fireEvent.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Save experience" })).toBeNull();
  });
});
