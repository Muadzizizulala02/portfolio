import { describe, expect, it } from "vitest";
import { experienceInputSchema, experienceUpdateSchema } from "./schema";

const MEDIA_ID = "7a1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b22";

const valid = {
  company: "Acme",
  role: "Engineer",
  startDate: "2022-03-01",
  description: "Built things",
};

function errorPaths(input: unknown): string[] {
  const result = experienceInputSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

describe("experienceInputSchema", () => {
  it("accepts a current role and normalizes optional fields to null", () => {
    expect(experienceInputSchema.parse(valid)).toEqual({
      ...valid,
      companyUrl: null,
      logoMediaId: null,
      endDate: null,
    });
  });

  it("treats a blank end date as present", () => {
    expect(experienceInputSchema.parse({ ...valid, endDate: "" }).endDate).toBeNull();
  });

  it("bounds company and role to 1-100 characters", () => {
    expect(errorPaths({ ...valid, company: "" })).toEqual(["company"]);
    expect(errorPaths({ ...valid, role: "x".repeat(101) })).toEqual(["role"]);
    expect(experienceInputSchema.safeParse({ ...valid, role: "x".repeat(100) }).success).toBe(true);
  });

  it("allows only an https company URL", () => {
    expect(errorPaths({ ...valid, companyUrl: "http://acme.com" })).toEqual(["companyUrl"]);
    expect(errorPaths({ ...valid, companyUrl: "javascript:alert(1)" })).toEqual(["companyUrl"]);
    expect(
      experienceInputSchema.safeParse({ ...valid, companyUrl: "https://acme.com" }).success,
    ).toBe(true);
  });

  it("limits the description to 5,000 characters", () => {
    expect(errorPaths({ ...valid, description: "x".repeat(5_001) })).toEqual(["description"]);
    expect(
      experienceInputSchema.safeParse({ ...valid, description: "x".repeat(5_000) }).success,
    ).toBe(true);
    expect(experienceInputSchema.safeParse({ ...valid, description: "" }).success).toBe(true);
  });

  it.each(["2022-13-01", "2022-02-30", "03/01/2022", "2022-3-1", "soon"])(
    "rejects %j as a start date",
    (startDate) => {
      expect(errorPaths({ ...valid, startDate })).toEqual(["startDate"]);
    },
  );

  it("accepts a real leap day", () => {
    expect(experienceInputSchema.safeParse({ ...valid, startDate: "2024-02-29" }).success).toBe(
      true,
    );
  });

  it("rejects an experience ending before it starts, on endDate", () => {
    expect(errorPaths({ ...valid, endDate: "2022-02-28" })).toEqual(["endDate"]);
  });

  it("accepts an end date equal to or after the start date", () => {
    expect(experienceInputSchema.safeParse({ ...valid, endDate: "2022-03-01" }).success).toBe(true);
    expect(experienceInputSchema.safeParse({ ...valid, endDate: "2023-01-01" }).success).toBe(true);
  });

  it("accepts a logo media id and rejects a malformed one", () => {
    expect(experienceInputSchema.safeParse({ ...valid, logoMediaId: MEDIA_ID }).success).toBe(true);
    expect(errorPaths({ ...valid, logoMediaId: "nope" })).toEqual(["logoMediaId"]);
  });
});

describe("experienceUpdateSchema", () => {
  it("requires an id and applies the same date rule", () => {
    const id = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
    expect(experienceUpdateSchema.safeParse({ ...valid, id }).success).toBe(true);
    expect(experienceUpdateSchema.safeParse(valid).success).toBe(false);
    expect(experienceUpdateSchema.safeParse({ ...valid, id, endDate: "2020-01-01" }).success).toBe(
      false,
    );
  });
});
