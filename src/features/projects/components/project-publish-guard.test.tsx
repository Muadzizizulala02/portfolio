// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UnsavedChangesProvider } from "@/components/admin/unsaved-changes";
import type { ProjectEdit } from "../schema";

const updateProject = vi.hoisted(() => vi.fn());
const setProjectStatus = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ updateProject, setProjectStatus, deleteProject: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/admin/preview-markdown", () => ({
  previewMarkdown: vi.fn().mockResolvedValue(""),
}));
vi.mock("@/features/media/components/media-upload", () => ({
  MediaUpload: () => null,
}));

import { ProjectForm } from "./project-form";
import { ProjectStatusActions } from "./project-status-actions";

const NOTE = "Save your changes before publishing.";

const edit: ProjectEdit = {
  project: {
    id: "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22",
    slug: "portfolio",
    title: "Portfolio",
    tagline: "My site",
    thumbnailMediaId: null,
    githubRepo: null,
    liveUrl: null,
    demoVideoUrl: null,
    demoVideoMediaId: null,
    body: null,
    status: "draft",
    featured: false,
    position: 0,
    publishedAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
  thumbnail: null,
  demoVideo: null,
  skillIds: [],
  screenshots: [],
};

function renderEditor() {
  return render(
    <UnsavedChangesProvider>
      <ProjectStatusActions id={edit.project.id} title="Portfolio" status="draft" />
      <ProjectForm edit={edit} groups={[]} publicBaseUrl="https://cdn.example.com" />
    </UnsavedChangesProvider>,
  );
}

const publishButton = () => screen.getByRole("button", { name: "Publish" });

async function save(): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Save project" }));
  });
}

describe("publishing a project with unsaved edits", () => {
  beforeEach(() => {
    updateProject.mockReset().mockResolvedValue({ success: true, data: edit.project });
    setProjectStatus.mockReset().mockResolvedValue({ success: true, data: {} });
  });

  afterEach(cleanup);

  it("blocks Publish with a note once a field is edited", async () => {
    renderEditor();
    expect(publishButton().getAttribute("aria-disabled")).toBeNull();

    fireEvent.change(screen.getByLabelText("Tagline"), { target: { value: "Changed" } });

    expect(publishButton().getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(NOTE)).toBeTruthy();
    await act(async () => {
      fireEvent.click(publishButton());
    });
    expect(setProjectStatus).not.toHaveBeenCalled();
  });

  it("enables Publish again after a successful save", async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText("Tagline"), { target: { value: "Changed" } });
    await save();

    expect(publishButton().getAttribute("aria-disabled")).toBeNull();
    expect(screen.queryByText(NOTE)).toBeNull();
    await act(async () => {
      fireEvent.click(publishButton());
    });
    expect(setProjectStatus).toHaveBeenCalledTimes(1);
  });

  it("stays blocked when a second save fails after an earlier success", async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText("Tagline"), { target: { value: "One" } });
    await save();
    expect(publishButton().getAttribute("aria-disabled")).toBeNull();

    updateProject.mockResolvedValue({ success: false, error: "Check the highlighted fields" });
    fireEvent.change(screen.getByLabelText("Tagline"), { target: { value: "Two" } });
    await save();

    expect(publishButton().getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText(NOTE)).toBeTruthy();
  });

  it("stays blocked while a second save is pending, until it succeeds", async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText("Tagline"), { target: { value: "One" } });
    await save();

    let resolve: (value: unknown) => void = () => undefined;
    updateProject.mockReturnValue(new Promise((r) => (resolve = r)));
    fireEvent.change(screen.getByLabelText("Tagline"), { target: { value: "Two" } });
    await save();

    expect(publishButton().getAttribute("aria-disabled")).toBe("true");
    expect(screen.queryByText("Project saved.")).toBeNull();

    await act(async () => resolve({ success: true, data: edit.project }));
    expect(publishButton().getAttribute("aria-disabled")).toBeNull();
    expect(screen.getByText("Project saved.")).toBeTruthy();
  });
});
