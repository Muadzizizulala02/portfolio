import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { reactions } from "@/db/schema";
import { createPost, setPostStatus } from "@/features/posts/repository";
import { input, publish } from "@tests/posts-fixtures";
import { MISSING } from "@tests/shared-fixtures";
import { findPublishedPostId, getReactionSummary, setReaction } from "./repository";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const ALICE = "0b8c9a42-7e0d-4f6e-8d57-1b7a2d9c4e22";
const BOB = "3a1f6d5e-9c2b-4e8a-b1d4-6f7e8a9b0c11";
const ZERO_COUNTS = { thumbsup: 0, heart: 0, fire: 0, tada: 0, thinking: 0 };

describe("reactions repository", () => {
  describe("findPublishedPostId", () => {
    it("finds a published post by slug", () =>
      withTestDb(async () => {
        const post = await publish("hello");
        expect(await findPublishedPostId("hello")).toBe(post.id);
      }));

    it("returns null for a draft, an unpublished post and an unknown slug", () =>
      withTestDb(async () => {
        await createPost(input({ slug: "draft" }));
        const gone = await publish("gone");
        await setPostStatus(gone.id, "draft");

        expect(await findPublishedPostId("draft")).toBeNull();
        expect(await findPublishedPostId("gone")).toBeNull();
        expect(await findPublishedPostId("nope")).toBeNull();
      }));
  });

  describe("getReactionSummary", () => {
    it("always has all five emoji keys, zero when absent", () =>
      withTestDb(async () => {
        const post = await publish("hello");
        expect(await getReactionSummary(post.id)).toEqual({ counts: ZERO_COUNTS, mine: [] });
      }));

    it("counts every visitor and lists only the asking visitor's emoji in canonical order", () =>
      withTestDb(async () => {
        const post = await publish("hello");
        await setReaction(post.id, ALICE, "fire", true);
        await setReaction(post.id, ALICE, "thumbsup", true);
        await setReaction(post.id, BOB, "fire", true);

        expect(await getReactionSummary(post.id, ALICE)).toEqual({
          counts: { ...ZERO_COUNTS, thumbsup: 1, fire: 2 },
          mine: ["thumbsup", "fire"],
        });
        expect((await getReactionSummary(post.id, BOB)).mine).toEqual(["fire"]);
        expect((await getReactionSummary(post.id)).mine).toEqual([]);
      }));

    it("does not mix reactions between posts", () =>
      withTestDb(async () => {
        const first = await publish("first");
        const second = await publish("second");
        await setReaction(first.id, ALICE, "heart", true);

        expect((await getReactionSummary(second.id, ALICE)).counts.heart).toBe(0);
      }));
  });

  describe("setReaction", () => {
    it("is idempotent: the same request twice leaves count 1", () =>
      withTestDb(async (db) => {
        const post = await publish("hello");
        await setReaction(post.id, ALICE, "heart", true);
        const summary = await setReaction(post.id, ALICE, "heart", true);

        expect(summary.counts.heart).toBe(1);
        expect(await db.select().from(reactions)).toHaveLength(1);
      }));

    it("survives identical concurrent requests", () =>
      withTestDb(async (db) => {
        const post = await publish("hello");
        const results = await Promise.all([
          setReaction(post.id, ALICE, "tada", true),
          setReaction(post.id, ALICE, "tada", true),
        ]);

        expect(results.map((summary) => summary.counts.tada)).toEqual([1, 1]);
        expect(await db.select().from(reactions)).toHaveLength(1);
      }));

    it("withdraws a reaction", () =>
      withTestDb(async () => {
        const post = await publish("hello");
        await setReaction(post.id, ALICE, "heart", true);
        const summary = await setReaction(post.id, ALICE, "heart", false);

        expect(summary).toEqual({ counts: ZERO_COUNTS, mine: [] });
      }));

    it("withdrawing a reaction the visitor never gave is a no-op", () =>
      withTestDb(async (db) => {
        const post = await publish("hello");
        await setReaction(post.id, BOB, "heart", true);
        const summary = await setReaction(post.id, ALICE, "heart", false);

        expect(summary.counts.heart).toBe(1);
        expect(summary.mine).toEqual([]);
        expect(await db.select().from(reactions).where(eq(reactions.visitorId, BOB))).toHaveLength(
          1,
        );
      }));

    it("withdraws only the named emoji", () =>
      withTestDb(async () => {
        const post = await publish("hello");
        await setReaction(post.id, ALICE, "heart", true);
        await setReaction(post.id, ALICE, "fire", true);
        const summary = await setReaction(post.id, ALICE, "heart", false);

        expect(summary.mine).toEqual(["fire"]);
      }));

    it("rejects a reaction for a post that does not exist", () =>
      withTestDb(async () => {
        await expect(setReaction(MISSING, ALICE, "heart", true)).rejects.toThrow();
      }));
  });
});
