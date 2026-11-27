import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { experiences, media } from "@/db/schema";
import { createExperience as createRow, listExperiences } from "./repository";
import { createExperience, deleteExperience, updateExperience } from "./actions";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

type Db = Parameters<Parameters<typeof withTestDb>[0]>[0];

const valid = {
  company: "Acme",
  role: "Engineer",
  startDate: "2022-03-01",
  description: "Built things",
};

const row = {
  company: "Seed",
  companyUrl: null,
  logoMediaId: null,
  role: "Dev",
  startDate: "2019-01-01",
  endDate: null,
  description: "",
};

function fieldErrorsOf(result: { success: boolean }): Record<string, string[]> {
  return (result as { fieldErrors?: Record<string, string[]> }).fieldErrors ?? {};
}

async function insertMedia(db: Db, overrides: Partial<typeof media.$inferInsert> = {}) {
  const [inserted] = await db
    .insert(media)
    .values({
      kind: "image",
      key: `k-${Math.random()}`,
      contentType: "image/png",
      bytes: 1,
      finalizedAt: new Date(),
      ...overrides,
    })
    .returning();
  return inserted!;
}

describe("experience actions", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  describe("owner guard", () => {
    beforeEach(() => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    });

    const cases: [string, (id: string) => Promise<unknown>][] = [
      ["createExperience", () => createExperience(valid)],
      ["updateExperience", (id) => updateExperience({ ...valid, id, company: "Changed" })],
      ["deleteExperience", (id) => deleteExperience(id)],
    ];

    it.each(cases)("%s rejects a non-owner with no write and no revalidate", (_name, call) =>
      withTestDb(async (db) => {
        const seeded = await createRow(row);
        const before = await db.select().from(experiences);

        await expect(call(seeded.id)).rejects.toThrow("NEXT_REDIRECT");

        expect(await db.select().from(experiences)).toEqual(before);
        expect(revalidatePath).not.toHaveBeenCalled();
      }),
    );
  });

  describe("createExperience", () => {
    it("saves a current role and revalidates", () =>
      withTestDb(async () => {
        const result = await createExperience(valid);
        expect(result).toMatchObject({ success: true, data: { company: "Acme", endDate: null } });
        expect(await listExperiences()).toHaveLength(1);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("rejects an experience ending before it starts, keyed on endDate", () =>
      withTestDb(async () => {
        const result = await createExperience({ ...valid, endDate: "2021-01-01" });
        expect(result.success).toBe(false);
        expect(Object.keys(fieldErrorsOf(result))).toEqual(["endDate"]);
        expect(await listExperiences()).toEqual([]);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects a non-https company URL and an impossible date", () =>
      withTestDb(async () => {
        const result = await createExperience({
          ...valid,
          companyUrl: "http://acme.com",
          startDate: "2022-02-30",
        });
        expect(Object.keys(fieldErrorsOf(result)).sort()).toEqual(["companyUrl", "startDate"]);
      }));

    it("accepts a finalized image logo", () =>
      withTestDb(async (db) => {
        const logo = await insertMedia(db);
        const result = await createExperience({ ...valid, logoMediaId: logo.id });
        expect(result).toMatchObject({ success: true, data: { logoMediaId: logo.id } });
      }));

    it("rejects a missing, pending or non-image logo", () =>
      withTestDb(async (db) => {
        const pending = await insertMedia(db, { finalizedAt: null });
        const file = await insertMedia(db, { kind: "file", contentType: "application/pdf" });
        for (const logoMediaId of [MISSING, pending.id, file.id]) {
          const result = await createExperience({ ...valid, logoMediaId });
          expect(Object.keys(fieldErrorsOf(result))).toEqual(["logoMediaId"]);
        }
        expect(await listExperiences()).toEqual([]);
      }));

    it("returns a generic error without leaking details when the write fails", () =>
      withTestDb(async (db) => {
        vi.spyOn(db, "insert").mockImplementationOnce(() => {
          throw new Error("connection lost with secret details");
        });
        const result = await createExperience(valid);
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
        vi.restoreAllMocks();
      }));

    it("returns a friendly error when the logo disappears mid-write", () =>
      withTestDb(async (db) => {
        vi.spyOn(db, "insert").mockImplementationOnce(() => {
          throw Object.assign(new Error("fk"), { code: "23503" });
        });
        const result = await createExperience(valid);
        expect((result as { error: string }).error).toMatch(/no longer exists/);
        vi.restoreAllMocks();
      }));
  });

  describe("updateExperience", () => {
    it("updates and can mark the role as ended", () =>
      withTestDb(async () => {
        const seeded = await createRow(row);
        const result = await updateExperience({
          ...valid,
          id: seeded.id,
          startDate: "2019-01-01",
          endDate: "2020-01-01",
        });
        expect(result).toMatchObject({ success: true, data: { endDate: "2020-01-01" } });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("reports an unknown id and invalid input without revalidating", () =>
      withTestDb(async () => {
        const missing = await updateExperience({ ...valid, id: MISSING });
        expect(missing).toEqual({ success: false, error: "Experience not found" });
        const invalid = await updateExperience({ ...valid, id: "nope", role: "" });
        expect(Object.keys(fieldErrorsOf(invalid)).sort()).toEqual(["id", "role"]);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects a bad logo reference on update", () =>
      withTestDb(async () => {
        const seeded = await createRow(row);
        const result = await updateExperience({ ...valid, id: seeded.id, logoMediaId: MISSING });
        expect(Object.keys(fieldErrorsOf(result))).toEqual(["logoMediaId"]);
      }));
  });

  describe("deleteExperience", () => {
    it("removes the experience and revalidates", () =>
      withTestDb(async () => {
        const seeded = await createRow(row);
        await expect(deleteExperience(seeded.id)).resolves.toEqual({
          success: true,
          data: undefined,
        });
        expect(await listExperiences()).toEqual([]);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("rejects a malformed id and handles a write failure", () =>
      withTestDb(async (db) => {
        expect((await deleteExperience("nope")).success).toBe(false);
        vi.spyOn(db, "delete").mockImplementationOnce(() => {
          throw new Error("boom");
        });
        const result = await deleteExperience(MISSING);
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
        vi.restoreAllMocks();
      }));
  });
});
