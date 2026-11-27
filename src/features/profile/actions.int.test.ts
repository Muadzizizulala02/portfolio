import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media, profile, socialLinks } from "@/db/schema";
import { saveSocialLinks } from "./repository";
import { searchIconsAction, updateProfile, updateSocialLinks } from "./actions";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const valid = {
  name: "Ada",
  headline: "Engineer",
  bio: "Bio",
  currentFocus: "",
  contactEmail: "ada@example.com",
};
const link = { platform: "github", label: "GitHub", url: "https://github.com/ada" };

type Db = Parameters<Parameters<typeof withTestDb>[0]>[0];

const counts = async (db: Db) => ({
  profile: (await db.select().from(profile)).length,
  links: (await db.select().from(socialLinks)).length,
});

describe("profile actions", () => {
  beforeEach(() => {
    requireOwner.mockReset();
    requireOwner.mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  describe("owner guard", () => {
    beforeEach(() => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    });

    it("updateProfile rejects a non-owner before any write", () =>
      withTestDb(async (db) => {
        await expect(updateProfile(valid)).rejects.toThrow("NEXT_REDIRECT");
        expect(await counts(db)).toEqual({ profile: 0, links: 0 });
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("updateSocialLinks rejects a non-owner and keeps the saved links", () =>
      withTestDb(async (db) => {
        await saveSocialLinks([link]);
        await expect(updateSocialLinks([])).rejects.toThrow("NEXT_REDIRECT");
        expect(await counts(db)).toEqual({ profile: 0, links: 1 });
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("searchIconsAction rejects a non-owner", async () => {
      await expect(searchIconsAction("git")).rejects.toThrow("NEXT_REDIRECT");
    });
  });

  describe("updateProfile", () => {
    it("saves a valid profile and revalidates the site", () =>
      withTestDb(async (db) => {
        const result = await updateProfile(valid);
        expect(result.success).toBe(true);
        expect((await counts(db)).profile).toBe(1);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("returns field errors for invalid input and writes nothing", () =>
      withTestDb(async (db) => {
        const result = await updateProfile({ ...valid, contactEmail: "nope", name: "" });
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["contactEmail", "name"]);
        }
        expect((await counts(db)).profile).toBe(0);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects a reference to missing media", () =>
      withTestDb(async (db) => {
        const result = await updateProfile({
          ...valid,
          avatarMediaId: "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11",
        });
        expect(result.success).toBe(false);
        if (!result.success) expect(result.fieldErrors).toHaveProperty("avatarMediaId");
        expect((await counts(db)).profile).toBe(0);
      }));

    it("accepts a finalized image avatar", () =>
      withTestDb(async (db) => {
        const [image] = await db
          .insert(media)
          .values({
            kind: "image",
            key: "k",
            contentType: "image/png",
            bytes: 1,
            finalizedAt: new Date(),
          })
          .returning();
        const result = await updateProfile({ ...valid, avatarMediaId: image!.id });
        expect(result.success).toBe(true);
      }));

    it("returns a generic error when the write fails", () =>
      withTestDb(async (db) => {
        vi.spyOn(db, "insert").mockImplementationOnce(() => {
          throw new Error("connection lost with secret details");
        });
        const result = await updateProfile(valid);
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
        vi.restoreAllMocks();
      }));
  });

  describe("updateSocialLinks", () => {
    it("replaces the links and revalidates", () =>
      withTestDb(async (db) => {
        const result = await updateSocialLinks([link, { ...link, label: "Mastodon" }]);
        expect(result.success).toBe(true);
        expect((await counts(db)).links).toBe(2);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("keys field errors by row and leaves existing links untouched", () =>
      withTestDb(async (db) => {
        await saveSocialLinks([link]);
        const result = await updateSocialLinks([link, link, { ...link, url: "http://x.com" }]);
        expect(result.success).toBe(false);
        if (!result.success) expect(Object.keys(result.fieldErrors ?? {})).toEqual(["links.2.url"]);
        expect((await counts(db)).links).toBe(1);
      }));

    it("rejects a platform that is not a Simple Icons slug, keyed by row", () =>
      withTestDb(async (db) => {
        const result = await updateSocialLinks([link, { ...link, platform: "not-a-real-icon" }]);
        expect(result.success).toBe(false);
        if (!result.success) {
          expect(Object.keys(result.fieldErrors ?? {})).toEqual(["links.1.platform"]);
        }
        expect((await counts(db)).links).toBe(0);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects input that is not an array", () =>
      withTestDb(async () => {
        const result = await updateSocialLinks("nope" as never);
        expect(result.success).toBe(false);
      }));
  });

  describe("searchIconsAction", () => {
    it("returns matching icons", async () => {
      const result = await searchIconsAction("github");
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.map((icon) => icon.slug)).toContain("github");
    });

    it("rejects an over-long query", async () => {
      const result = await searchIconsAction("x".repeat(51));
      expect(result.success).toBe(false);
    });

    it("returns nothing for a blank query", async () => {
      const result = await searchIconsAction("   ");
      expect(result).toEqual({ success: true, data: [] });
    });
  });
});
