import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import {
  createExperience,
  deleteExperience,
  findExperience,
  listExperiences,
  updateExperience,
} from "./repository";
import type { ParsedExperienceInput } from "./schema";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

const input = (overrides: Partial<ParsedExperienceInput> = {}): ParsedExperienceInput => ({
  company: "Acme",
  companyUrl: null,
  logoMediaId: null,
  role: "Engineer",
  startDate: "2020-01-01",
  endDate: null,
  description: "",
  ...overrides,
});

describe("experience repository", () => {
  it("lists current roles first, then by start date descending", () =>
    withTestDb(async () => {
      await createExperience(
        input({ company: "Old", startDate: "2015-01-01", endDate: "2018-01-01" }),
      );
      await createExperience(
        input({ company: "Recent", startDate: "2019-01-01", endDate: "2021-06-01" }),
      );
      await createExperience(input({ company: "Current A", startDate: "2022-01-01" }));
      await createExperience(input({ company: "Current B", startDate: "2023-05-01" }));
      await createExperience(
        input({ company: "Same end later start", startDate: "2020-03-01", endDate: "2021-06-01" }),
      );

      const listed = await listExperiences();
      expect(listed.map((e) => e.company)).toEqual([
        "Current B",
        "Current A",
        "Same end later start",
        "Recent",
        "Old",
      ]);
    }));

  it("round-trips dates as ISO strings and nulls", () =>
    withTestDb(async () => {
      const created = await createExperience(
        input({ startDate: "2024-02-29", endDate: "2024-12-31" }),
      );
      expect(created).toMatchObject({
        startDate: "2024-02-29",
        endDate: "2024-12-31",
        companyUrl: null,
        logoMediaId: null,
      });
      expect(await findExperience(created.id)).toEqual(created);
      expect(await findExperience(MISSING)).toBeNull();
    }));

  it("updates every field, including clearing the end date", () =>
    withTestDb(async () => {
      const created = await createExperience(input({ endDate: "2021-01-01" }));
      const updated = await updateExperience(
        created.id,
        input({ company: "Globex", role: "Lead", endDate: null, description: "Now leading" }),
      );
      expect(updated).toMatchObject({ company: "Globex", role: "Lead", endDate: null });
      expect(await updateExperience(MISSING, input())).toBeNull();
    }));

  it("deletes an experience", () =>
    withTestDb(async () => {
      const created = await createExperience(input());
      await deleteExperience(created.id);
      expect(await listExperiences()).toEqual([]);
    }));
});
