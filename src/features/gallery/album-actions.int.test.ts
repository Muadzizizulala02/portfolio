import { beforeEach, describe, expect, it, vi } from "vitest";
import { MISSING, dataOf, fieldErrorsOf } from "@tests/shared-fixtures";
import { withTestDb } from "@tests/test-db";
import { createAlbum, deleteAlbum, renameAlbum, reorderAlbums } from "./album-actions";
import * as repository from "./album-repository";
import type { Album } from "./album-schema";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const DUPLICATE = ["An album with this name already exists"];

const added = async (name: string) => dataOf<Album>(await createAlbum({ name }));
const names = async () => (await repository.listAlbums()).map((album) => album.name);

describe("album actions", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  it.each([
    ["createAlbum", () => createAlbum({ name: "A" })],
    ["renameAlbum", () => renameAlbum({ id: MISSING, name: "A" })],
    ["deleteAlbum", () => deleteAlbum(MISSING)],
    ["reorderAlbums", () => reorderAlbums([])],
  ])("%s requires the Owner", async (_name, call) => {
    requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(call()).rejects.toThrow("NEXT_REDIRECT");
  });

  it("creates, renames, reorders and deletes, revalidating each time", () =>
    withTestDb(async () => {
      const first = await added(" Japan ");
      const second = await added("Alps");
      expect(first).toMatchObject({ name: "Japan", slug: "japan" });

      dataOf(await renameAlbum({ id: first.id, name: "Nippon" }));
      dataOf(await reorderAlbums([second.id, first.id]));
      expect(await names()).toEqual(["Alps", "Nippon"]);

      dataOf(await deleteAlbum(second.id));
      expect(await names()).toEqual(["Nippon"]);
      expect(revalidatePath).toHaveBeenCalledTimes(5);
      expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    }));

  it.each([
    ["  ", "Name is required"],
    ["a".repeat(51), "Names are limited to 50 characters"],
  ])("rejects the name %j", (name, message) =>
    withTestDb(async () => {
      expect(fieldErrorsOf(await createAlbum({ name })).name).toEqual([message]);
      expect(await names()).toEqual([]);
    }),
  );

  it("rejects a name that differs only in case, on create and rename", () =>
    withTestDb(async () => {
      await added("Japan");
      const other = await added("Alps");

      expect(fieldErrorsOf(await createAlbum({ name: "JAPAN" })).name).toEqual(DUPLICATE);
      const renamed = await renameAlbum({ id: other.id, name: "japan" });
      expect(fieldErrorsOf(renamed).name).toEqual(DUPLICATE);
      expect(await names()).toEqual(["Japan", "Alps"]);
    }));

  it("reports a missing album and invalid ids", () =>
    withTestDb(async () => {
      const missing = { success: false, error: "Album not found" };
      expect(await renameAlbum({ id: MISSING, name: "A" })).toMatchObject(missing);
      expect(await deleteAlbum(MISSING)).toMatchObject(missing);
      expect((await deleteAlbum("nope")).success).toBe(false);
      expect((await reorderAlbums(["nope"])).success).toBe(false);
    }));

  it("refuses a reorder that no longer matches", () =>
    withTestDb(async () => {
      await added("Japan");

      expect(await reorderAlbums([MISSING])).toMatchObject({
        success: false,
        error: "The list changed. Reload the page and try again.",
      });
    }));

  it("hides the cause of an unexpected failure", () =>
    withTestDb(async () => {
      vi.spyOn(repository, "createAlbum").mockRejectedValueOnce(new Error("secret"));
      vi.spyOn(repository, "reorderAlbums").mockRejectedValueOnce(new Error("secret"));
      vi.spyOn(repository, "findAlbum").mockRejectedValueOnce(new Error("secret"));
      const generic = { success: false, error: "Something went wrong. Please try again." };

      expect(await createAlbum({ name: "A" })).toEqual(generic);
      expect(await reorderAlbums([])).toEqual(generic);
      expect(await deleteAlbum(MISSING)).toEqual(generic);
    }));
});
