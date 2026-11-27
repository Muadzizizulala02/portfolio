// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Skill, SkillCategory, SkillGroup } from "@/features/skills/schema";
import { SkillMultiselect } from "./skill-multiselect";

const category = (id: string, name: string): SkillCategory => ({ id, name, position: 0 });
const skill = (id: string, categoryId: string, name: string): Skill => ({
  id,
  categoryId,
  name,
  note: null,
  url: null,
  iconSlug: null,
  iconMediaId: null,
  position: 0,
});

const groups: SkillGroup[] = [
  {
    category: category("c1", "Frameworks"),
    skills: [skill("s1", "c1", "React"), skill("s2", "c1", "Next.js")],
  },
  { category: category("c2", "Empty"), skills: [] },
  { category: category("c3", "Languages"), skills: [skill("s3", "c3", "TypeScript")] },
];

afterEach(cleanup);

const checkbox = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });

describe("SkillMultiselect", () => {
  it("groups skills by category and hides categories without skills", () => {
    render(<SkillMultiselect groups={groups} selectedIds={[]} />);
    const frameworks = screen.getByRole("group", { name: "Frameworks" });
    expect(
      within(frameworks)
        .getAllByRole("checkbox")
        .map((c) => (c as HTMLInputElement).value),
    ).toEqual(["s1", "s2"]);
    expect(screen.getByRole("group", { name: "Languages" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Empty" })).toBeNull();
  });

  it("is a labelled fieldset of native checkboxes named skillIds", () => {
    render(<SkillMultiselect groups={groups} selectedIds={["s2"]} />);
    expect(screen.getByRole("group", { name: "Tech stack" })).toBeTruthy();
    expect(checkbox("React").name).toBe("skillIds");
    expect(checkbox("Next.js").checked).toBe(true);
    expect(checkbox("React").checked).toBe(false);
  });

  it("toggles skills and reports the selection count", () => {
    const onChange = vi.fn();
    render(<SkillMultiselect groups={groups} selectedIds={[]} onChange={onChange} />);
    expect(screen.getByRole("status").textContent).toBe("0 of 20 selected");
    fireEvent.click(checkbox("React"));
    fireEvent.click(checkbox("TypeScript"));
    expect(screen.getByRole("status").textContent).toBe("2 of 20 selected");
    fireEvent.click(checkbox("React"));
    expect(checkbox("React").checked).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("disables the unchecked skills once the limit is reached", () => {
    const many = Array.from({ length: 21 }, (_, i) => skill(`k${i}`, "c1", `Skill ${i}`));
    const big: SkillGroup[] = [{ category: category("c1", "Big"), skills: many }];
    render(<SkillMultiselect groups={big} selectedIds={many.slice(0, 20).map((s) => s.id)} />);
    expect(checkbox("Skill 20").disabled).toBe(true);
    expect(checkbox("Skill 0").disabled).toBe(false);
    fireEvent.click(checkbox("Skill 0"));
    expect(checkbox("Skill 20").disabled).toBe(false);
  });

  it("points to the skills page when there are none", () => {
    render(<SkillMultiselect groups={[]} selectedIds={[]} />);
    expect(screen.getByRole("link", { name: "Add skills" }).getAttribute("href")).toBe(
      "/admin/skills",
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("shows its errors", () => {
    render(
      <SkillMultiselect groups={groups} selectedIds={[]} errors={["Choose at most 20 skills"]} />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Choose at most 20 skills");
  });
});
