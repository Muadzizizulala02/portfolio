import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { media, profile } from "@/db/schema";
import {
  findProfileMediaErrors,
  getProfile,
  listSocialLinks,
  saveSocialLinks,
  upsertProfile,
} from "./repository";
import type { ParsedProfileInput } from "./schema";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const base: ParsedProfileInput = {
  name: "Ada",
  headline: "Engineer",
  bio: "Bio",
  currentFocus: "",
  contactEmail: "ada@example.com",
  avatarMediaId: null,
  resumeMediaId: null,
};

const finalizedAt = new Date("2026-01-01T00:00:00Z");

describe("profile repository", () => {
  it("getProfile returns null before anything is saved", () =>
    withTestDb(async () => {
      await expect(getProfile()).resolves.toBeNull();
    }));

  it("upsertProfile creates then updates the single row", () =>
    withTestDb(async (db) => {
      const created = await upsertProfile(base);
      expect(created.id).toBe(1);

      const updated = await upsertProfile({ ...base, name: "Grace", currentFocus: "Compilers" });
      expect(updated.name).toBe("Grace");

      const rows = await db.select().from(profile);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: 1, name: "Grace", currentFocus: "Compilers" });
      expect(await getProfile()).toMatchObject({ name: "Grace" });
    }));

  it("upsertProfile can clear a media reference", () =>
    withTestDb(async (db) => {
      const [image] = await db
        .insert(media)
        .values({ kind: "image", key: "k", contentType: "image/png", bytes: 1, finalizedAt })
        .returning();
      await upsertProfile({ ...base, avatarMediaId: image!.id });
      const cleared = await upsertProfile({ ...base, avatarMediaId: null });
      expect(cleared.avatarMediaId).toBeNull();
    }));
});

describe("social links repository", () => {
  const link = (label: string) => ({
    platform: label.toLowerCase(),
    label,
    url: `https://${label.toLowerCase()}.com/ada`,
  });

  it("saveSocialLinks replaces the list and orders by input index", () =>
    withTestDb(async () => {
      await saveSocialLinks([link("One"), link("Two")]);
      const saved = await saveSocialLinks([link("Three"), link("Four"), link("Five")]);

      expect(saved.map((item) => item.label)).toEqual(["Three", "Four", "Five"]);
      expect(saved.map((item) => item.position)).toEqual([0, 1, 2]);
      const listed = await listSocialLinks();
      expect(listed.map((item) => item.label)).toEqual(["Three", "Four", "Five"]);
    }));

  it("saveSocialLinks with an empty list clears everything", () =>
    withTestDb(async () => {
      await saveSocialLinks([link("One")]);
      await expect(saveSocialLinks([])).resolves.toEqual([]);
      await expect(listSocialLinks()).resolves.toEqual([]);
    }));
});

describe("findProfileMediaErrors", () => {
  const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";

  it("accepts null references", () =>
    withTestDb(async () => {
      await expect(findProfileMediaErrors(base)).resolves.toEqual({});
    }));

  it("accepts a finalized image avatar and a finalized file résumé", () =>
    withTestDb(async (db) => {
      const [image] = await db
        .insert(media)
        .values({ kind: "image", key: "a", contentType: "image/png", bytes: 1, finalizedAt })
        .returning();
      const [file] = await db
        .insert(media)
        .values({ kind: "file", key: "b", contentType: "application/pdf", bytes: 1, finalizedAt })
        .returning();
      const errors = await findProfileMediaErrors({
        ...base,
        avatarMediaId: image!.id,
        resumeMediaId: file!.id,
      });
      expect(errors).toEqual({});
    }));

  it("reports a missing row, a pending row and the wrong kind", () =>
    withTestDb(async (db) => {
      const [pending] = await db
        .insert(media)
        .values({ kind: "image", key: "p", contentType: "image/png", bytes: 1 })
        .returning();
      const [image] = await db
        .insert(media)
        .values({ kind: "image", key: "i", contentType: "image/png", bytes: 1, finalizedAt })
        .returning();

      const missing = await findProfileMediaErrors({ ...base, avatarMediaId: MISSING });
      expect(Object.keys(missing)).toEqual(["avatarMediaId"]);

      const notFinal = await findProfileMediaErrors({ ...base, avatarMediaId: pending!.id });
      expect(Object.keys(notFinal)).toEqual(["avatarMediaId"]);

      const wrongKind = await findProfileMediaErrors({ ...base, resumeMediaId: image!.id });
      expect(Object.keys(wrongKind)).toEqual(["resumeMediaId"]);
    }));
});
