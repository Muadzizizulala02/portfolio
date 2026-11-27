import { beforeEach, describe, expect, it, vi } from "vitest";

const requireOwner = vi.hoisted(() => vi.fn());
const notFound = vi.hoisted(() => vi.fn());
const getProjectForEdit = vi.hoisted(() => vi.fn());
const listSkillsByCategory = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/navigation", () => ({ notFound }));
vi.mock("@/env", () => ({ env: { PUBLIC_MEDIA_BASE_URL: "https://cdn.example.com" } }));
vi.mock("@/features/projects/repository", () => ({ getProjectForEdit }));
vi.mock("@/features/skills/repository", () => ({ listSkillsByCategory }));
vi.mock("@/features/projects/components/project-form", () => ({ ProjectForm: () => null }));
vi.mock("@/features/projects/components/project-status-actions", () => ({
  ProjectStatusActions: () => null,
}));

import AdminEditProjectPage from "./page";

const ID = "7f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";
const NOT_FOUND = new Error("NEXT_HTTP_ERROR_FALLBACK;404");

const edit = { project: { id: ID, title: "Site", status: "draft" } };

const render = (id: string) => AdminEditProjectPage({ params: Promise.resolve({ id }) });

describe("admin edit project page", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    notFound.mockReset().mockImplementation(() => {
      throw NOT_FOUND;
    });
    getProjectForEdit.mockReset().mockResolvedValue(edit);
    listSkillsByCategory.mockReset().mockResolvedValue([]);
  });

  it("checks the Owner before loading any data", async () => {
    await render(ID);
    expect(requireOwner).toHaveBeenCalledTimes(1);
    const guard = requireOwner.mock.invocationCallOrder[0]!;
    expect(guard).toBeLessThan(getProjectForEdit.mock.invocationCallOrder[0]!);
    expect(guard).toBeLessThan(listSkillsByCategory.mock.invocationCallOrder[0]!);
  });

  it("loads nothing for a non-Owner", async () => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    await expect(render(ID)).rejects.toThrow("NEXT_REDIRECT");
    expect(getProjectForEdit).not.toHaveBeenCalled();
    expect(listSkillsByCategory).not.toHaveBeenCalled();
  });

  it("calls notFound for an id that is not a uuid, without touching the database", async () => {
    await expect(render("not-a-uuid")).rejects.toBe(NOT_FOUND);
    expect(notFound).toHaveBeenCalledTimes(1);
    expect(getProjectForEdit).not.toHaveBeenCalled();
  });

  it("calls notFound for an unknown project", async () => {
    getProjectForEdit.mockResolvedValue(null);
    await expect(render(ID)).rejects.toBe(NOT_FOUND);
    expect(notFound).toHaveBeenCalledTimes(1);
  });

  it("renders the edit page for a known project", async () => {
    const page = await render(ID);
    expect(page).toBeTruthy();
    expect(getProjectForEdit).toHaveBeenCalledWith(ID);
    expect(notFound).not.toHaveBeenCalled();
  });
});
