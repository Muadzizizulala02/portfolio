// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Skill, SkillGroup } from "../schema";

const actions = vi.hoisted(() => ({
  createCategory: vi.fn(),
  renameCategory: vi.fn(),
  deleteCategory: vi.fn(),
  reorderCategories: vi.fn(),
  createSkill: vi.fn(),
  updateSkill: vi.fn(),
  deleteSkill: vi.fn(),
  reorderSkills: vi.fn(),
}));

vi.mock("../actions", () => actions);
vi.mock("@/components/admin/search-icons", () => ({ searchIconsAction: vi.fn() }));
vi.mock("@/components/admin/icon-picker", () => ({ IconPicker: () => null }));
vi.mock("@/components/admin/preview-markdown", () => ({ previewMarkdown: vi.fn() }));
vi.mock("@/features/media/components/media-upload", () => ({ MediaUpload: () => null }));

import { SkillsManager } from "./skills-manager";

const skill = (
  id: string,
  categoryId: string,
  name: string,
  extra: Partial<Skill> = {},
): Skill => ({
  id,
  categoryId,
  name,
  iconSlug: null,
  iconMediaId: null,
  url: null,
  note: null,
  position: 0,
  ...extra,
});

const groups: SkillGroup[] = [
  {
    category: { id: "c1", name: "Frameworks", position: 0 },
    skills: [
      skill("s1", "c1", "Next.js", { iconSlug: "nextdotjs", note: "App Router" }),
      skill("s2", "c1", "React", { iconMediaId: "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11" }),
    ],
  },
  { category: { id: "c2", name: "Languages", position: 1 }, skills: [] },
];

function renderManager(list: readonly SkillGroup[] = groups) {
  return render(
    <SkillsManager groups={list} iconMedia={{}} publicBaseUrl="https://cdn.example.com" />,
  );
}

const section = (name: string) => screen.getByRole("region", { name });
const click = (name: string | RegExp) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });

describe("SkillsManager", () => {
  beforeEach(() => {
    for (const mock of Object.values(actions)) {
      mock.mockReset().mockResolvedValue({ success: true, data: undefined });
    }
  });

  afterEach(cleanup);

  it("shows each category with its skills, notes and icon summaries", () => {
    renderManager();
    const frameworks = within(section("Frameworks"));
    expect(frameworks.getByText("Next.js")).toBeTruthy();
    expect(frameworks.getByText("App Router")).toBeTruthy();
    expect(frameworks.getByText("Icon: nextdotjs")).toBeTruthy();
    expect(frameworks.getByText("Icon: uploaded image")).toBeTruthy();
    expect(within(section("Languages")).getByText("No skills in Languages yet")).toBeTruthy();
  });

  it("asks for a category first when there are none", () => {
    renderManager([]);
    expect(screen.getByText("Add a category before adding skills.")).toBeTruthy();
  });

  it("shows the server's refusal when deleting a category that still has skills", async () => {
    actions.deleteCategory.mockResolvedValue({
      success: false,
      error: "Move or delete the 2 skills in Frameworks first",
    });
    renderManager();
    await click("Delete Frameworks");
    await click("Confirm delete");

    expect(actions.deleteCategory).toHaveBeenCalledWith("c1");
    const alert = await within(section("Frameworks")).findByRole("alert");
    expect(alert.textContent).toBe("Move or delete the 2 skills in Frameworks first");
  });

  it("announces a deleted skill", async () => {
    renderManager();
    await click("Delete React");
    await click("Confirm delete");
    expect(actions.deleteSkill).toHaveBeenCalledWith("s2");
    await waitFor(() => expect(screen.getByText("Deleted React.")).toBeTruthy());
  });

  it("reorders categories optimistically and saves the ids", async () => {
    renderManager();
    await click("Move Frameworks down");

    expect(actions.reorderCategories).toHaveBeenCalledWith(["c2", "c1"]);
    const names = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(["Languages", "Frameworks"]);
  });

  it("reverts the category order and shows the message when saving fails", async () => {
    actions.reorderCategories.mockResolvedValue({ success: false, error: "The list changed." });
    renderManager();
    await click("Move Frameworks down");

    await waitFor(() => expect(screen.getByText("The list changed.")).toBeTruthy());
    const names = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(["Frameworks", "Languages"]);
  });

  it("reorders skills within their category", async () => {
    renderManager();
    await click("Move Next.js down");
    expect(actions.reorderSkills).toHaveBeenCalledWith("c1", ["s2", "s1"]);
  });

  it("adds a skill through the category's form and closes it afterwards", async () => {
    renderManager();
    await click("Add skill to Languages");
    const form = within(section("Languages"));
    fireEvent.change(form.getByLabelText("Skill name"), { target: { value: "Go" } });
    await act(async () => {
      fireEvent.click(form.getByRole("button", { name: "Add skill" }));
    });

    expect(actions.createSkill).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: "c2", name: "Go" }),
    );
    await waitFor(() => expect(screen.getByText("Skill added.")).toBeTruthy());
    expect(form.queryByRole("button", { name: "Add skill" })).toBeNull();
  });

  it("renames a category and edits a skill in place", async () => {
    renderManager();
    await click("Rename Languages");
    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "Langs" } });
    await click("Save category");
    expect(actions.renameCategory).toHaveBeenCalledWith({ id: "c2", name: "Langs" });
    await waitFor(() => expect(screen.getByText("Category renamed.")).toBeTruthy());

    await click("Edit Next.js");
    await click("Save skill");
    expect(actions.updateSkill).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1", categoryId: "c1", name: "Next.js" }),
    );
    await waitFor(() => expect(screen.getByText("Saved Next.js.")).toBeTruthy());
  });

  it("adds a category and announces it", async () => {
    renderManager();
    fireEvent.change(screen.getByLabelText("New category name"), { target: { value: "Tools" } });
    await click("Add category");
    expect(actions.createCategory).toHaveBeenCalledWith({ id: undefined, name: "Tools" });
    await waitFor(() => expect(screen.getByText("Category added.")).toBeTruthy());
    expect(screen.getByLabelText<HTMLInputElement>("New category name").value).toBe("");
  });
});
