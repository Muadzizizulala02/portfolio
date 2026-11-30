// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Experience } from "../schema";

const deleteExperience = vi.hoisted(() => vi.fn());

vi.mock("../actions", () => ({ deleteExperience }));
vi.mock("./experience-form", () => ({ ExperienceForm: () => null }));

import { ExperienceRow } from "./experience-row";

const experience: Experience = {
  id: "1",
  company: "Acme",
  companyUrl: null,
  logoMediaId: null,
  role: "Engineer",
  startDate: "2020-01-01",
  endDate: null,
  description: "",
};

const onNotice = vi.fn();

async function click(name: string): Promise<void> {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("ExperienceRow delete confirmation", () => {
  beforeEach(() => {
    deleteExperience.mockReset().mockResolvedValue({ success: true, data: undefined });
    onNotice.mockReset();
    render(
      <ExperienceRow
        experience={experience}
        logo={null}
        publicBaseUrl="https://cdn.example.com"
        onNotice={onNotice}
      />,
    );
  });

  afterEach(cleanup);

  it("asks for confirmation on the first click without deleting", async () => {
    await click("Delete Engineer at Acme");

    expect(screen.getByRole("button", { name: "Confirm delete" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Keep Engineer at Acme" })).toBeTruthy();
    expect(deleteExperience).not.toHaveBeenCalled();
  });

  it("cancels with Keep and returns focus to the delete button", async () => {
    await click("Delete Engineer at Acme");
    await click("Keep Engineer at Acme");

    expect(screen.queryByRole("button", { name: "Confirm delete" })).toBeNull();
    expect(deleteExperience).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Delete Engineer at Acme" }),
    );
  });

  it("deletes once when confirmed", async () => {
    await click("Delete Engineer at Acme");
    await click("Confirm delete");

    expect(deleteExperience).toHaveBeenCalledTimes(1);
    expect(deleteExperience).toHaveBeenCalledWith("1");
    expect(onNotice).toHaveBeenCalledWith("Deleted Engineer at Acme.");
  });
});
