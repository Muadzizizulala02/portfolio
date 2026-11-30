import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { MISSING, dataOf, fieldErrorsOf, insertMedia } from "@tests/shared-fixtures";
import { createCertificate, deleteCertificate } from "./actions";
import { listCertificates } from "./repository";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const pdf = { kind: "file", contentType: "application/pdf" } as const;

describe("certificate actions", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  it("requires the Owner before creating or deleting", () =>
    withTestDb(async () => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
      await expect(createCertificate({ title: "AWS", mediaId: MISSING })).rejects.toThrow();
      await expect(deleteCertificate(MISSING)).rejects.toThrow();
    }));

  it("creates a certificate, lists newest first with its file, and revalidates", () =>
    withTestDb(async (db) => {
      const first = await insertMedia(db, pdf);
      const second = await insertMedia(db, pdf);

      dataOf(await createCertificate({ title: " Older ", mediaId: first.id }));
      await new Promise((resolve) => setTimeout(resolve, 5));
      dataOf(await createCertificate({ title: "Newer", mediaId: second.id }));

      const listed = await listCertificates();
      expect(listed.map((item) => [item.title, item.media.id])).toEqual([
        ["Newer", second.id],
        ["Older", first.id],
      ]);
      expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    }));

  it("asks for a title and a file", () =>
    withTestDb(async () => {
      const errors = fieldErrorsOf(await createCertificate({ title: "  ", mediaId: "" }));
      expect(errors.title).toEqual(["Title is required"]);
      expect(errors.mediaId).toEqual(["Upload the certificate PDF"]);
    }));

  it.each([
    ["an image", "image", "The selected file is not a valid certificate."],
    ["a missing file", null, "The selected certificate was not found. Upload it again."],
  ])("rejects %s", (_name, kind, message) =>
    withTestDb(async (db) => {
      const mediaId = kind ? (await insertMedia(db)).id : MISSING;
      const result = await createCertificate({ title: "AWS", mediaId });
      expect(fieldErrorsOf(result).mediaId).toEqual([message]);
      expect(await listCertificates()).toEqual([]);
    }),
  );

  it("deletes a certificate and rejects an invalid id", () =>
    withTestDb(async (db) => {
      const file = await insertMedia(db, pdf);
      const created = dataOf<{ id: string }>(
        await createCertificate({ title: "AWS", mediaId: file.id }),
      );

      expect((await deleteCertificate("nope")).success).toBe(false);
      expect((await deleteCertificate(created.id)).success).toBe(true);
      expect(await listCertificates()).toEqual([]);
    }));
});
