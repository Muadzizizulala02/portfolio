import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { MISSING, dataOf, fieldErrorsOf, insertMedia } from "@tests/shared-fixtures";
import { createCertificate, deleteCertificate, updateCertificate } from "./actions";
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

  it("saves a searched logo or an uploaded one", () =>
    withTestDb(async (db) => {
      const file = await insertMedia(db, pdf);
      const logo = await insertMedia(db);
      const created = dataOf<{ id: string }>(
        await createCertificate({ title: "AWS", mediaId: file.id, iconSlug: "github" }),
      );
      expect((await listCertificates())[0]).toMatchObject({ iconSlug: "github", iconMedia: null });

      const input = { id: created.id, title: "Renamed", mediaId: file.id };
      dataOf(await updateCertificate({ ...input, iconSlug: "", iconMediaId: logo.id }));

      const [saved] = await listCertificates();
      expect(saved).toMatchObject({ title: "Renamed", iconSlug: null });
      expect(saved!.iconMedia?.id).toBe(logo.id);
    }));

  it("rejects an unknown logo, a logo that is not an image, and both at once", () =>
    withTestDb(async (db) => {
      const file = await insertMedia(db, pdf);
      const logo = await insertMedia(db);
      const create = async (extra: Record<string, string>) =>
        fieldErrorsOf(await createCertificate({ title: "AWS", mediaId: file.id, ...extra }));

      expect((await create({ iconSlug: "no-such-logo" })).iconSlug).toEqual([
        "Choose a logo from the logo search",
      ]);
      expect((await create({ iconMediaId: file.id })).iconMediaId).toEqual([
        "The selected file is not a valid logo.",
      ]);
      expect((await create({ iconSlug: "github", iconMediaId: logo.id })).iconMediaId).toEqual([
        "Use either a logo from the search or an uploaded image, not both",
      ]);
      expect(await listCertificates()).toEqual([]);
    }));

  it("guards updates and reports a missing certificate", () =>
    withTestDb(async (db) => {
      const file = await insertMedia(db, pdf);
      const input = { id: MISSING, title: "AWS", mediaId: file.id };
      expect(await updateCertificate(input)).toMatchObject({
        success: false,
        error: "Certificate not found",
      });
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
      await expect(updateCertificate(input)).rejects.toThrow();
    }));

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
