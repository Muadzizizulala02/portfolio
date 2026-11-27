// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";
import type { Skill, SkillCategory } from "../schema";

const createSkill = vi.hoisted(() => vi.fn());
const updateSkill = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ createSkill, updateSkill }));
vi.mock("@/components/admin/search-icons", () => ({ searchIconsAction: vi.fn() }));
vi.mock("@/components/admin/icon-picker", () => ({
  IconPicker: ({
    name,
    value,
    onChange,
  }: {
    name: string;
    value: string;
    onChange: (slug: string, icon: { slug: string; title: string; hex: string }) => void;
  }) => (
    <>
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={() => onChange("react", { slug: "react", title: "React", hex: "61DAFB" })}
      >
        Pick React icon
      </button>
    </>
  ),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: ({ onUploaded, label }: { onUploaded: (media: Media) => void; label?: string }) => (
    <button type="button" onClick={() => onUploaded(icon)}>
      {label}
    </button>
  ),
}));

import { SkillForm } from "./skill-form";

const ICON_ID = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const icon: Media = {
  id: ICON_ID,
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

const categories: SkillCategory[] = [
  { id: "c1", name: "Frameworks", position: 0 },
  { id: "c2", name: "Languages", position: 1 },
];

const existing: Skill = {
  id: "s1",
  categoryId: "c2",
  name: "TypeScript",
  iconSlug: "typescript",
  iconMediaId: null,
  url: "https://www.typescriptlang.org",
  note: "Typed JS",
  position: 3,
};

function renderForm(props: Partial<Parameters<typeof SkillForm>[0]> = {}) {
  return render(
    <SkillForm
      categories={categories}
      defaultCategoryId="c1"
      iconMedia={null}
      publicBaseUrl="https://cdn.example.com"
      {...props}
    />,
  );
}

async function submit(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("SkillForm", () => {
  beforeEach(() => {
    createSkill.mockReset().mockResolvedValue({ success: true, data: existing });
    updateSkill.mockReset().mockResolvedValue({ success: true, data: existing });
  });

  afterEach(cleanup);

  it("creates a skill in the default category with the icon slug", async () => {
    renderForm();
    fireEvent.change(screen.getByLabelText("Skill name"), { target: { value: "React" } });
    fireEvent.click(screen.getByRole("button", { name: "Pick React icon" }));
    await submit("Add skill");

    expect(createSkill).toHaveBeenCalledWith({
      categoryId: "c1",
      name: "React",
      note: "",
      url: "",
      iconSlug: "react",
      iconMediaId: null,
      id: undefined,
    });
    expect(updateSkill).not.toHaveBeenCalled();
  });

  it("uploading an icon image clears the chosen slug", async () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Pick React icon" }));
    fireEvent.click(screen.getByRole("button", { name: "Upload icon" }));
    await submit("Add skill");

    expect(createSkill).toHaveBeenCalledWith(
      expect.objectContaining({ iconSlug: "", iconMediaId: ICON_ID }),
    );
  });

  it("choosing an icon removes an uploaded image", async () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Upload icon" }));
    fireEvent.click(screen.getByRole("button", { name: "Pick React icon" }));
    await submit("Add skill");

    expect(createSkill).toHaveBeenCalledWith(
      expect.objectContaining({ iconSlug: "react", iconMediaId: null }),
    );
  });

  it("removes the chosen icon with the remove button", async () => {
    renderForm({ skill: existing });
    fireEvent.click(screen.getByRole("button", { name: "Remove icon" }));
    await submit("Save skill");

    expect(updateSkill).toHaveBeenCalledWith(expect.objectContaining({ iconSlug: "" }));
  });

  it("edits an existing skill, keeping its category and fields", async () => {
    renderForm({ skill: existing });
    expect(screen.getByLabelText<HTMLSelectElement>("Category").value).toBe("c2");
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "c1" } });
    await submit("Save skill");

    expect(updateSkill).toHaveBeenCalledWith({
      id: "s1",
      categoryId: "c1",
      name: "TypeScript",
      note: "Typed JS",
      url: "https://www.typescriptlang.org",
      iconSlug: "typescript",
      iconMediaId: null,
    });
  });

  it("shows field errors on the right fields and keeps typed values", async () => {
    createSkill.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: { url: ["Enter a valid https:// URL"], iconMediaId: ["Use one icon"] },
    });
    renderForm();
    fireEvent.change(screen.getByLabelText("Link"), { target: { value: "http://x.com" } });
    await submit("Add skill");

    const alert = await screen.findAllByRole("alert");
    expect(alert[0]!.textContent).toContain("Link: Enter a valid https:// URL");
    expect(alert[0]!.textContent).toContain("Icon image: Use one icon");
    const url = screen.getByLabelText<HTMLInputElement>("Link");
    expect(url.getAttribute("aria-invalid")).toBe("true");
    expect(url.value).toBe("http://x.com");
  });

  it("calls onSaved after success and onCancel from the cancel button", async () => {
    const onSaved = vi.fn();
    const onCancel = vi.fn();
    renderForm({ onSaved, onCancel });
    await submit("Add skill");
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
