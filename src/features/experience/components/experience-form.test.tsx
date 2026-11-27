// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";
import type { Experience } from "../schema";

const createExperience = vi.hoisted(() => vi.fn());
const updateExperience = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ createExperience, updateExperience }));
vi.mock("@/components/admin/preview-markdown", () => ({
  previewMarkdown: vi.fn().mockResolvedValue(""),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: ({ onUploaded, label }: { onUploaded: (media: Media) => void; label?: string }) => (
    <button type="button" onClick={() => onUploaded(logo)}>
      {label}
    </button>
  ),
}));

import { ExperienceForm } from "./experience-form";

const LOGO_ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const logo: Media = {
  id: LOGO_ID,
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
};

const existing: Experience = {
  id: "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22",
  company: "Acme",
  companyUrl: "https://acme.com",
  logoMediaId: null,
  role: "Engineer",
  startDate: "2022-03-01",
  endDate: null,
  description: "Built things",
};

function renderForm(props: Partial<Parameters<typeof ExperienceForm>[0]> = {}) {
  return render(<ExperienceForm logo={null} publicBaseUrl="https://cdn.example.com" {...props} />);
}

async function submit(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

const endDate = () => screen.getByLabelText<HTMLInputElement>("End date");
const current = () => screen.getByLabelText<HTMLInputElement>("I currently work here");

describe("ExperienceForm", () => {
  beforeEach(() => {
    createExperience.mockReset().mockResolvedValue({ success: true, data: existing });
    updateExperience.mockReset().mockResolvedValue({ success: true, data: existing });
  });

  afterEach(cleanup);

  it("submits a new ended role with the typed dates", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Company"), { target: { value: "Globex" } });
    fireEvent.change(screen.getByLabelText("Role"), { target: { value: "Lead" } });
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2020-01-01" } });
    fireEvent.change(endDate(), { target: { value: "2021-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Upload logo" }));
    await submit("Add experience");

    expect(createExperience).toHaveBeenCalledWith({
      company: "Globex",
      companyUrl: "",
      logoMediaId: LOGO_ID,
      role: "Lead",
      startDate: "2020-01-01",
      endDate: "2021-01-01",
      description: "",
      id: undefined,
    });
  });

  it("clears and disables the end date for a current role, and sends no end date", async () => {
    renderForm();
    fireEvent.change(endDate(), { target: { value: "2021-01-01" } });
    fireEvent.click(current());

    expect(endDate().disabled).toBe(true);
    expect(endDate().value).toBe("");

    await submit("Add experience");
    expect(createExperience).toHaveBeenCalledWith(expect.objectContaining({ endDate: null }));

    fireEvent.click(current());
    expect(endDate().disabled).toBe(false);
  });

  it("starts an existing current role checked with the end date disabled", async () => {
    renderForm({ experience: existing });
    expect(current().checked).toBe(true);
    expect(endDate().disabled).toBe(true);

    await submit("Save experience");
    expect(updateExperience).toHaveBeenCalledWith(
      expect.objectContaining({ id: existing.id, endDate: null, company: "Acme" }),
    );
    expect(createExperience).not.toHaveBeenCalled();
  });

  it("starts a new entry with the current-role box unchecked", () => {
    renderForm();
    expect(current().checked).toBe(false);
    expect(endDate().disabled).toBe(false);
  });

  it("shows the server's endDate error on the end date field and keeps typed values", async () => {
    createExperience.mockResolvedValue({
      success: false,
      error: "End date can't be before the start date",
      fieldErrors: { endDate: ["End date can't be before the start date"] },
    });
    renderForm();
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2022-01-01" } });
    fireEvent.change(endDate(), { target: { value: "2021-01-01" } });
    await submit("Add experience");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("End date: End date can't be before the start date");
    expect(endDate().getAttribute("aria-invalid")).toBe("true");
    expect(endDate().value).toBe("2021-01-01");
  });

  it("calls onSaved after a successful save and onCancel from the cancel button", async () => {
    const onSaved = vi.fn();
    const onCancel = vi.fn();
    renderForm({ onSaved, onCancel });
    await submit("Add experience");
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("lets the owner remove the logo", async () => {
    renderForm({ experience: { ...existing, logoMediaId: LOGO_ID }, logo });
    fireEvent.click(screen.getByRole("button", { name: "Remove logo" }));
    await submit("Save experience");
    expect(updateExperience).toHaveBeenCalledWith(expect.objectContaining({ logoMediaId: null }));
  });
});
