// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";

const updateProfile = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ updateProfile }));
vi.mock("@/components/admin/preview-markdown", () => ({
  previewMarkdown: vi.fn().mockResolvedValue(""),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: ({
    kind,
    onUploaded,
    label,
  }: {
    kind: "image" | "file";
    onUploaded: (media: Media) => void;
    label?: string;
  }) => (
    <button type="button" onClick={() => onUploaded(kind === "image" ? image : file)}>
      {label}
    </button>
  ),
}));

import { ProfileForm } from "./profile-form";

const BASE = "https://cdn.example.com/b";
const IMAGE_ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const FILE_ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";

const mediaBase = {
  key: "k",
  contentType: "x",
  bytes: 1,
  width: 10,
  height: 10,
  alt: "Me",
  createdAt: new Date(0),
  finalizedAt: new Date(0),
};
const image: Media = { ...mediaBase, id: IMAGE_ID, kind: "image", variantWidths: [320] };
const file: Media = { ...mediaBase, id: FILE_ID, kind: "file", variantWidths: [] };

const initial = {
  name: "Ada",
  headline: "Engineer",
  bio: "Bio text",
  currentFocus: "Compilers",
  contactEmail: "ada@example.com",
};

function renderForm(props: Partial<Parameters<typeof ProfileForm>[0]> = {}) {
  return render(
    <ProfileForm initial={initial} avatar={null} resume={null} publicBaseUrl={BASE} {...props} />,
  );
}

async function submit(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save profile" }));
  });
}

describe("ProfileForm", () => {
  beforeEach(() => {
    updateProfile.mockReset().mockResolvedValue({ success: true, data: {} });
  });

  afterEach(cleanup);

  it("renders the initial values in labelled fields", () => {
    renderForm();
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Ada");
    expect(screen.getByLabelText<HTMLInputElement>("Headline").value).toBe("Engineer");
    expect(screen.getByLabelText<HTMLTextAreaElement>("Bio").value).toBe("Bio text");
    expect(screen.getByLabelText<HTMLTextAreaElement>("Current focus").value).toBe("Compilers");
    expect(screen.getByLabelText<HTMLInputElement>("Contact email").value).toBe("ada@example.com");
  });

  it("submits the edited values and confirms the save", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Grace" } });
    await submit();

    expect(updateProfile).toHaveBeenCalledWith({
      ...initial,
      name: "Grace",
      avatarMediaId: null,
      resumeMediaId: null,
    });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Profile saved"));
  });

  it("shows the error summary and field errors, and keeps the typed values", async () => {
    updateProfile.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { contactEmail: ["Enter a valid email address"] },
    });
    renderForm();
    fireEvent.change(screen.getByLabelText("Contact email"), { target: { value: "nope" } });
    await submit();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Contact email: Enter a valid email address");
    const input = screen.getByLabelText<HTMLInputElement>("Contact email");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.value).toBe("nope");
  });

  it("sends the uploaded avatar and résumé ids", async () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Upload avatar" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload résumé" }));
    await submit();

    expect(updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ avatarMediaId: IMAGE_ID, resumeMediaId: FILE_ID }),
    );
  });

  it("shows the current avatar and résumé and lets the owner remove them", async () => {
    renderForm({ avatar: image, resume: file });
    expect(screen.getByRole("img", { name: "Me" }).getAttribute("src")).toBe(
      `${BASE}/media/${IMAGE_ID}/320.webp`,
    );
    expect(screen.getByRole("link", { name: "Current résumé" }).getAttribute("href")).toBe(
      `${BASE}/media/${FILE_ID}/original`,
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove avatar" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove résumé" }));
    await submit();

    expect(updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ avatarMediaId: null, resumeMediaId: null }),
    );
  });
  it("clears the saved message as soon as the owner edits again", async () => {
    renderForm();
    await submit();
    await waitFor(() => expect(screen.getByText("Profile saved.")).toBeTruthy());

    fireEvent.change(screen.getByLabelText("Headline"), { target: { value: "Changed" } });
    expect(screen.queryByText("Profile saved.")).toBeNull();
  });

  it("clears the saved message after a media change", async () => {
    renderForm();
    await submit();
    await waitFor(() => expect(screen.getByText("Profile saved.")).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Upload avatar" }));
    expect(screen.queryByText("Profile saved.")).toBeNull();
  });

  it("ignores a second submit while a save is pending", async () => {
    updateProfile.mockReturnValue(new Promise(() => undefined));
    renderForm();
    const form = screen.getByRole("button", { name: "Save profile" }).closest("form")!;

    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(updateProfile).toHaveBeenCalledTimes(1);
  });

  it("does not require a bio", () => {
    renderForm({ initial: { ...initial, bio: "" } });
    expect(screen.getByLabelText<HTMLTextAreaElement>("Bio").required).toBe(false);
  });
});
