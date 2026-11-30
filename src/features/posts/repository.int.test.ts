import { eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { UNIQUE_VIOLATION, pgErrorCode } from "@/db/errors";
import { media, posts, reactions } from "@/db/schema";
import { insertMedia } from "@tests/shared-fixtures";
import { input, publish, react } from "@tests/posts-fixtures";
import {
  createPost,
  deletePost,
  findPost,
  getPostForEdit,
  getPublishedPost,
  getPublishedPostPreview,
  listAllPosts,
  listPublishedPosts,
  setPostStatus,
  updatePost,
} from "./repository";

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());

const MISSING = "6f1d2c1e-3b0a-4f43-9a52-0f5f7a6a9b11";
const OWNER_DAY = new Date("2023-05-17T12:00:00.000Z");

describe("posts repository", () => {
  describe("public reads", () => {
    it("getPublishedPostPreview returns only title and excerpt, and null for drafts and unknown slugs", () =>
      withTestDb(async () => {
        await publish("live", { title: "Live", excerpt: "Teaser", body: "secret body" });
        await createPost(input({ slug: "secret", title: "Hidden" }));
        expect(await getPublishedPostPreview("live")).toEqual({ title: "Live", excerpt: "Teaser" });
        expect(await getPublishedPostPreview("secret")).toBeNull();
        expect(await getPublishedPostPreview("nope")).toBeNull();
      }));

    it("getPublishedPost returns null for a draft slug", () =>
      withTestDb(async () => {
        await createPost(input({ slug: "secret" }));
        expect(await getPublishedPost("secret")).toBeNull();
        expect(await getPublishedPost("nope")).toBeNull();
      }));

    it("getPublishedPost returns null again once a published post is unpublished", () =>
      withTestDb(async () => {
        const post = await publish("gone");
        await setPostStatus(post.id, "draft");
        expect(await getPublishedPost("gone")).toBeNull();
      }));

    it("getPublishedPost returns the card fields, rendered body and read time", () =>
      withTestDb(async (db) => {
        const cover = await insertMedia(db, { width: 100, height: 50, variantWidths: [320] });
        const body = `Some **bold** text ${"word ".repeat(400)}`;
        const post = await publish("full", { excerpt: "Teaser", body, coverMediaId: cover.id });

        const detail = await getPublishedPost("full");

        expect(detail).toMatchObject({
          id: post.id,
          slug: "full",
          title: "full",
          excerpt: "Teaser",
          readTimeMinutes: 3,
        });
        expect(detail!.cover?.id).toBe(cover.id);
        expect(detail!.publishedAt).toEqual(post.publishedAt);
        expect(detail!.bodyHtml).toContain("<strong>bold</strong>");
        expect(detail).not.toHaveProperty("body");
      }));

    it("sanitizes the rendered body", () =>
      withTestDb(async () => {
        await publish("xss", { body: "hi <script>alert(1)</script>" });
        expect((await getPublishedPost("xss"))!.bodyHtml).not.toContain("<script");
      }));

    it("returns a null cover when none is set", () =>
      withTestDb(async () => {
        await publish("bare");
        expect((await getPublishedPost("bare"))!.cover).toBeNull();
      }));

    it("lists published posts newest first with read time", () =>
      withTestDb(async (db) => {
        const old = await publish("old", { body: "one two three" });
        const recent = await publish("recent", { body: "word ".repeat(250) });
        await createPost(input({ slug: "draft" }));
        await db
          .update(posts)
          .set({ publishedAt: new Date("2020-01-01T00:00:00Z") })
          .where(eq(posts.id, old.id));

        const list = await listPublishedPosts();

        expect(list.map((post) => [post.slug, post.readTimeMinutes])).toEqual([
          ["recent", 2],
          ["old", 1],
        ]);
        expect(list[0]).toMatchObject({ id: recent.id, cover: null });
        expect(list[0]).not.toHaveProperty("body");
        expect(list[0]).not.toHaveProperty("bodyHtml");
      }));

    it("breaks a publishedAt tie by id, descending", () =>
      withTestDb(async (db) => {
        const [a, b, c] = [await publish("a"), await publish("b"), await publish("c")];
        await db.update(posts).set({ publishedAt: OWNER_DAY });

        const expected = [a.id, b.id, c.id].sort().reverse();
        expect((await listPublishedPosts()).map((post) => post.id)).toEqual(expected);
      }));

    it("returns an empty list when nothing is published", () =>
      withTestDb(async () => {
        await createPost(input());
        expect(await listPublishedPosts()).toEqual([]);
      }));
  });

  describe("publishing", () => {
    it("sets publishedAt on the first publish and none on a draft", () =>
      withTestDb(async () => {
        const draft = await createPost(input());
        expect(draft).toMatchObject({ status: "draft", publishedAt: null });

        const published = await setPostStatus(draft.id, "published");

        expect(published!.status).toBe("published");
        expect(published!.publishedAt).toBeInstanceOf(Date);
      }));

    it("keeps an Owner-edited publishedAt on unpublish and republish", () =>
      withTestDb(async () => {
        const post = await publish("kept");
        await updatePost(post.id, input({ slug: "kept", publishedAt: OWNER_DAY }));

        const unpublished = await setPostStatus(post.id, "draft");
        expect(unpublished!.publishedAt).toEqual(OWNER_DAY);

        const republished = await setPostStatus(post.id, "published");
        expect(republished!.publishedAt).toEqual(OWNER_DAY);
      }));

    it("keeps a publishedAt the Owner supplied before the first publish", () =>
      withTestDb(async () => {
        const draft = await createPost(input({ publishedAt: OWNER_DAY }));
        const published = await setPostStatus(draft.id, "published");
        expect(published!.publishedAt).toEqual(OWNER_DAY);
      }));

    it("returns null for an unknown id", () =>
      withTestDb(async () => {
        expect(await setPostStatus(MISSING, "published")).toBeNull();
      }));
  });

  describe("writes", () => {
    it("creates a title-only draft with empty excerpt and body", () =>
      withTestDb(async () => {
        const post = await createPost(input({ excerpt: "", body: "" }));
        expect(post).toMatchObject({ excerpt: "", body: "", coverMediaId: null });
      }));

    it("updates the editable fields and returns the row", () =>
      withTestDb(async (db) => {
        const cover = await insertMedia(db);
        const post = await createPost(input());

        const updated = await updatePost(
          post.id,
          input({
            slug: "renamed",
            title: "Renamed",
            excerpt: "E",
            body: "B",
            coverMediaId: cover.id,
          }),
        );

        expect(updated).toMatchObject({
          slug: "renamed",
          title: "Renamed",
          excerpt: "E",
          body: "B",
          coverMediaId: cover.id,
        });
        expect((await findPost(post.id))!.title).toBe("Renamed");
      }));

    it("keeps publishedAt when the update does not supply one", () =>
      withTestDb(async () => {
        const post = await publish("stay");
        const updated = await updatePost(post.id, input({ slug: "stay" }));
        expect(updated!.publishedAt).toEqual(post.publishedAt);
      }));

    it("keeps the exact stored time when the submitted day is the stored UTC day", () =>
      withTestDb(async (db) => {
        const post = await publish("late");
        const lateEvening = new Date("2024-03-09T23:30:00.000Z");
        await db.update(posts).set({ publishedAt: lateEvening }).where(eq(posts.id, post.id));

        const unchanged = await updatePost(
          post.id,
          input({ slug: "late", publishedAt: new Date("2024-03-09T12:00:00.000Z") }),
        );
        expect(unchanged!.publishedAt).toEqual(lateEvening);

        const moved = await updatePost(
          post.id,
          input({ slug: "late", publishedAt: new Date("2024-03-10T12:00:00.000Z") }),
        );
        expect(moved!.publishedAt).toEqual(new Date("2024-03-10T12:00:00.000Z"));
      }));

    it("stores leading whitespace in the body untouched", () =>
      withTestDb(async () => {
        const body = "    indented code\n";
        const post = await createPost(input({ body }));
        expect((await findPost(post.id))!.body).toBe(body);
      }));

    it("clears the cover when the update has none", () =>
      withTestDb(async (db) => {
        const cover = await insertMedia(db);
        const post = await createPost(input({ coverMediaId: cover.id }));
        const updated = await updatePost(post.id, input());
        expect(updated!.coverMediaId).toBeNull();
      }));

    it("returns null when updating an unknown id", () =>
      withTestDb(async () => {
        expect(await updatePost(MISSING, input())).toBeNull();
      }));

    it("raises a unique violation for a duplicate slug", () =>
      withTestDb(async () => {
        await createPost(input({ slug: "taken" }));
        const other = await createPost(input({ slug: "other" }));

        const onCreate = await createPost(input({ slug: "taken" })).catch(pgErrorCode);
        const onUpdate = await updatePost(other.id, input({ slug: "taken" })).catch(pgErrorCode);

        expect(onCreate).toBe(UNIQUE_VIOLATION);
        expect(onUpdate).toBe(UNIQUE_VIOLATION);
      }));

    it("unpublishing keeps reactions; deleting removes them", () =>
      withTestDb(async (db) => {
        const post = await publish("liked");
        await react(db, post.id);
        await react(db, post.id, "fire");

        await setPostStatus(post.id, "draft");
        expect(await db.select().from(reactions)).toHaveLength(2);

        await deletePost(post.id);
        expect(await db.select().from(reactions)).toHaveLength(0);
        expect(await findPost(post.id)).toBeNull();
      }));

    it("deleting a post leaves its cover media in place", () =>
      withTestDb(async (db) => {
        const cover = await insertMedia(db);
        const post = await createPost(input({ coverMediaId: cover.id }));
        await deletePost(post.id);
        expect(await db.select().from(media)).toHaveLength(1);
      }));
  });

  describe("admin reads", () => {
    it("listAllPosts includes drafts, newest update first", () =>
      withTestDb(async (db) => {
        const first = await createPost(input({ slug: "first" }));
        await createPost(input({ slug: "second" }));
        await publish("third");
        await db
          .update(posts)
          .set({ updatedAt: new Date("2030-01-01T00:00:00Z") })
          .where(eq(posts.id, first.id));

        const list = await listAllPosts();

        expect(list.map((post) => [post.slug, post.status])).toEqual([
          ["first", "draft"],
          ["third", "published"],
          ["second", "draft"],
        ]);
        expect(list[0]).toMatchObject({ id: first.id, title: "Hello", publishedAt: null });
        expect(list[0]).not.toHaveProperty("body");
      }));

    it("getPostForEdit returns the row and its cover", () =>
      withTestDb(async (db) => {
        const cover = await insertMedia(db);
        const post = await createPost(input({ coverMediaId: cover.id }));

        const edit = await getPostForEdit(post.id);

        expect(edit!.post.id).toBe(post.id);
        expect(edit!.cover?.id).toBe(cover.id);
      }));

    it("getPostForEdit has no cover for a post without one, and null for an unknown id", () =>
      withTestDb(async () => {
        const post = await createPost(input());
        expect((await getPostForEdit(post.id))!.cover).toBeNull();
        expect(await getPostForEdit(MISSING)).toBeNull();
      }));
  });
});
