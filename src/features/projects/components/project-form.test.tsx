// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@/features/media/schema";
import type { Skill, SkillGroup } from "@/features/skills/schema";
import type { ProjectEdit } from "../schema";

const updateProject = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ updateProject }));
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

import { ProjectForm } from "./project-form";

const PROJECT_ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";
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

const skill = (id: string, name: string): Skill => ({
  id,
  categoryId: "c1",
  name,
  note: null,
  url: null,
  iconSlug: null,
  iconMediaId: null,
  position: 0,
});
const groups: SkillGroup[] = [
  {
    category: { id: "c1", name: "Frameworks", position: 0 },
    skills: [skill("s1", "React"), skill("s2", "Next.js")],
  },
];

const edit: ProjectEdit = {
  project: {
    id: PROJECT_ID,
    slug: "portfolio",
    title: "Portfolio",
    tagline: "My site",
    thumbnailMediaId: null,
    githubRepo: "me/portfolio",
    liveUrl: "https://me.dev",
    demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
    demoVideoMediaId: null,
    body: "# About",
    status: "draft",
    featured: true,
    position: 0,
    publishedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
  thumbnail: null,
  demoVideo: null,
  skillIds: ["s1"],
  screenshots: [{ id: "r1", media: image("m1"), caption: "Home" }],
};

function renderForm() {
  return render(
    <ProjectForm edit={edit} groups={groups} publicBaseUrl="https://cdn.example.com" />,
  );
}

async function save(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save project" }));
  });
}

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

describe("ProjectForm", () => {
  beforeEach(() => {
    updateProject.mockReset().mockResolvedValue({ success: true, data: edit.project });
  });

  afterEach(cleanup);

  it("shows the stored values", () => {
    renderForm();
    expect(field("Title").value).toBe("Portfolio");
    expect(field("Slug").value).toBe("portfolio");
    expect(field("Tagline").value).toBe("My site");
    expect(field("GitHub repository").value).toBe("me/portfolio");
    expect(field("Live site").value).toBe("https://me.dev");
    expect(field("Demo video link").value).toBe("https://youtu.be/dQw4w9WgXcQ");
    expect(field("Featured on the home page").checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "React" }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Next.js" }).checked).toBe(false);
  });

  it("submits the edited values with the project id", async () => {
    renderForm();
    fireEvent.change(field("Title"), { target: { value: "Renamed" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Next.js" }));
    fireEvent.click(field("Featured on the home page"));
    fireEvent.change(screen.getByLabelText("Caption for screenshot 1"), {
      target: { value: "Landing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Upload screenshots" }));
    await save();

    expect(updateProject).toHaveBeenCalledTimes(1);
    expect(updateProject).toHaveBeenCalledWith({
      id: PROJECT_ID,
      title: "Renamed",
      slug: "portfolio",
      tagline: "My site",
      body: "# About",
      githubRepo: "me/portfolio",
      liveUrl: "https://me.dev",
      demoVideoUrl: "https://youtu.be/dQw4w9WgXcQ",
      demoVideoMediaId: null,
      thumbnailMediaId: null,
      featured: false,
      skillIds: ["s1", "s2"],
      screenshots: [
        { mediaId: "m1", caption: "Landing" },
        { mediaId: "m-new", caption: "" },
      ],
    });
  });

  it("submits an uploaded demo video", async () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: "Upload demo video" }));
    await save();
    expect(updateProject).toHaveBeenCalledWith(
      expect.objectContaining({ demoVideoMediaId: "m-new" }),
    );
  });

  it("announces the save and clears the message on the next edit", async () => {
    renderForm();
    await save();
    expect(screen.getByText("Project saved.")).toBeTruthy();
    fireEvent.change(field("Tagline"), { target: { value: "New" } });
    expect(screen.queryByText("Project saved.")).toBeNull();
  });

  it("shows field errors beside the fields and in the summary", async () => {
    updateProject.mockResolvedValue({
      success: false,
      error: "Check the highlighted fields",
      fieldErrors: {
        slug: ["Slug already in use"],
        demoVideoUrl: ["Use a YouTube, Vimeo or Loom link"],
        "screenshots.0.mediaId": ["The selected screenshot was not found. Upload it again."],
      },
    });
    renderForm();
    await save();

    expect(field("Slug").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getAllByText("Slug already in use").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Use a YouTube, Vimeo or Loom link").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Screenshot 1 image: The selected screenshot was not found/),
    ).toBeTruthy();
    expect(field("Title").value).toBe("Portfolio");
  });

  it("shows a generic failure from a thrown action", async () => {
    updateProject.mockRejectedValue(new Error("boom"));
    renderForm();
    await save();
    expect(screen.getByRole("alert").textContent).toContain("Something went wrong");
  });

  it("ignores a second submit while one is in flight", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    updateProject.mockReturnValue(new Promise((r) => (resolve = r)));
    const { container } = renderForm();
    const form = container.querySelector("form")!;
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(updateProject).toHaveBeenCalledTimes(1);
    await act(async () => resolve({ success: true, data: edit.project }));
  });
});
