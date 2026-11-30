// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Skill } from "../schema";

const deleteSkill = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ deleteSkill }));
vi.mock("./skill-form", () => ({ SkillForm: () => null }));

import { SkillRow } from "./skill-row";

const skill: Skill = {
  id: "s1",
  categoryId: "c1",
  name: "React",
  iconSlug: null,
  iconMediaId: null,
  url: null,
  note: null,
  position: 0,
};

const onNotice = vi.fn();

async function click(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("SkillRow delete confirmation", () => {
  beforeEach(() => {
    deleteSkill.mockReset().mockResolvedValue({ success: true, data: undefined });
    onNotice.mockReset();
    render(
      <SkillRow
        skill={skill}
        categories={[]}
        iconMedia={null}
        publicBaseUrl="https://cdn.example.com"
        onNotice={onNotice}
      />,
    );
  });

  afterEach(cleanup);

  it("asks for confirmation on the first click without deleting", async () => {
    await click("Delete React");

    expect(screen.getByRole("button", { name: "Confirm delete" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep React" })).toBeTruthy();
    expect(deleteSkill).not.toHaveBeenCalled();
  });

  it("cancels with Keep and returns focus to the delete button", async () => {
    await click("Delete React");
    await click("Keep React");

    expect(screen.queryByRole("button", { name: "Confirm delete" })).toBeNull();
    expect(deleteSkill).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Delete React" }));
  });

  it("deletes once when confirmed", async () => {
    await click("Delete React");
    await click("Confirm delete");

    expect(deleteSkill).toHaveBeenCalledTimes(1);
    expect(deleteSkill).toHaveBeenCalledWith("s1");
    expect(onNotice).toHaveBeenCalledWith("Deleted React.");
  });
});
