import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestDb } from "@tests/test-db";
import { posts } from "@/db/schema";
import { dataOf, fieldErrorsOf, insertMedia, MISSING } from "@tests/shared-fixtures";
import { input as repoInput, publish, react, snapshot } from "@tests/posts-fixtures";
import { createPost, deletePost, setPostStatus, updatePost } from "./actions";
import { createPost as createInRepo, findPost } from "./repository";

const requireOwner = vi.hoisted(() => vi.fn());
const revalidatePath = vi.hoisted(() => vi.fn());

vi.mock("@/db/client", async () => (await import("@tests/test-db")).mockDbClient());
vi.mock("@/lib/auth/owner", () => ({ requireOwner }));
vi.mock("next/cache", () => ({ revalidatePath }));

const validInput = { title: "My Post", excerpt: "Teaser", body: "Body text" };

type Saved = { id: string; slug: string; status: string; publishedAt: Date | null };

describe("posts actions", () => {
  beforeEach(() => {
    requireOwner.mockReset().mockResolvedValue({ githubId: "1", name: "Owner" });
    revalidatePath.mockReset();
  });

  describe("owner guard", () => {
    beforeEach(() => {
      requireOwner.mockRejectedValue(new Error("NEXT_REDIRECT:/admin/sign-in"));
    });

    const cases: [string, (id: string) => Promise<unknown>][] = [
      ["createPost", () => createPost(validInput)],
      ["updatePost", (id) => updatePost({ ...validInput, id, title: "Hacked" })],
      ["deletePost", (id) => deletePost(id)],
      ["setPostStatus", (id) => setPostStatus(id, "published")],
    ];

    it.each(cases)("%s refuses a non-Owner without writing or revalidating", (_name, run) =>
      withTestDb(async (db) => {
        const post = await createInRepo(repoInput());
        await react(db, post.id);
        const before = await snapshot(db);

        await expect(run(post.id)).rejects.toThrow("NEXT_REDIRECT");

        expect(await snapshot(db)).toEqual(before);
        expect(revalidatePath).not.toHaveBeenCalled();
      }),
    );
  });

  describe("createPost", () => {
    it("creates a draft with only a title and revalidates the site", () =>
      withTestDb(async () => {
        const created = dataOf<Saved & { excerpt: string; body: string }>(
          await createPost({ title: "Brand New" }),
        );
        expect(created).toMatchObject({
          slug: "brand-new",
          status: "draft",
          excerpt: "",
          body: "",
          publishedAt: null,
        });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("saves every field and a cover image", () =>
      withTestDb(async (db) => {
        const cover = await insertMedia(db);
        const created = dataOf<Saved>(
          await createPost({ ...validInput, slug: "custom", coverMediaId: cover.id }),
        );
        expect(await findPost(created.id)).toMatchObject({
          slug: "custom",
          excerpt: "Teaser",
          body: "Body text",
          coverMediaId: cover.id,
        });
      }));

    it("rejects invalid input without writing or revalidating", () =>
      withTestDb(async (db) => {
        for (const bad of [
          { title: "" },
          { title: "x".repeat(121) },
          { ...validInput, excerpt: "x".repeat(301) },
          { ...validInput, body: "x".repeat(100_001) },
          { ...validInput, publishedAt: "2024-02-30" },
        ]) {
          expect((await createPost(bad)).success).toBe(false);
        }
        expect(await db.select().from(posts)).toHaveLength(0);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("asks for a slug when a non-Latin title cannot produce one", () =>
      withTestDb(async (db) => {
        const result = await createPost({ title: "日本語の記事" });
        expect(fieldErrorsOf(result).slug).toEqual(["Enter a slug using a–z, 0–9 and hyphens"]);
        expect(await db.select().from(posts)).toHaveLength(0);
      }));

    it("rejects a duplicate slug with a field error, not a 500", () =>
      withTestDb(async (db) => {
        await createPost({ title: "Same" });
        const result = await createPost({ title: "Same" });

        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result).slug).toEqual(["Slug already in use"]);
        expect(await db.select().from(posts)).toHaveLength(1);
      }));

    it("rejects a cover that does not exist, is not finalized or is not an image", () =>
      withTestDb(async (db) => {
        const pdf = await insertMedia(db, { kind: "file", contentType: "application/pdf" });
        const pending = await insertMedia(db, { finalizedAt: null });

        for (const id of [MISSING, pending.id]) {
          const result = await createPost({ ...validInput, coverMediaId: id });
          expect(fieldErrorsOf(result).coverMediaId).toEqual([
            "The selected cover was not found. Upload it again.",
          ]);
        }
        const wrongKind = await createPost({ ...validInput, coverMediaId: pdf.id });
        expect(fieldErrorsOf(wrongKind).coverMediaId).toEqual([
          "The selected file is not a valid cover.",
        ]);
        expect(await db.select().from(posts)).toHaveLength(0);
      }));

    it("returns a generic failure when the database write throws", () =>
      withTestDb(async () => {
        revalidatePath.mockImplementation(() => {
          throw new Error("boom");
        });
        const result = await createPost(validInput);
        expect(result).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
      }));
  });

  describe("updatePost", () => {
    it("updates the post and revalidates", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        const updated = dataOf<Saved & { title: string }>(
          await updatePost({ ...validInput, id: post.id, slug: "renamed" }),
        );
        expect(updated).toMatchObject({ id: post.id, slug: "renamed", title: "My Post" });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("lets a draft be saved while still incomplete", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        const result = await updatePost({ id: post.id, title: "Work in progress" });
        expect(dataOf<{ excerpt: string; body: string }>(result)).toMatchObject({
          excerpt: "",
          body: "",
        });
      }));

    it("returns not found for an unknown post", () =>
      withTestDb(async () => {
        expect(await updatePost({ ...validInput, id: MISSING })).toEqual({
          success: false,
          error: "Post not found",
        });
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("rejects a duplicate slug with a field error", () =>
      withTestDb(async () => {
        await createInRepo(repoInput({ slug: "taken" }));
        const other = await createInRepo(repoInput({ slug: "other" }));
        const result = await updatePost({ ...validInput, id: other.id, slug: "taken" });
        expect(fieldErrorsOf(result).slug).toEqual(["Slug already in use"]);
      }));

    it("rejects a bad cover reference without writing", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        const result = await updatePost({ ...validInput, id: post.id, coverMediaId: MISSING });
        expect(fieldErrorsOf(result).coverMediaId).toHaveLength(1);
        expect((await findPost(post.id))!.title).toBe("Hello");
      }));

    it("refuses to blank the excerpt or body of a published post", () =>
      withTestDb(async () => {
        const post = await publish("live");
        const result = await updatePost({ id: post.id, title: "live" });

        expect(result.success).toBe(false);
        expect(fieldErrorsOf(result)).toEqual({
          excerpt: ["Excerpt is required while the post is published"],
          body: ["Body is required while the post is published"],
        });
        expect((await findPost(post.id))!.body).toBe("Some body text");
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("keeps an Owner-edited publishedAt as noon UTC through unpublish and republish", () =>
      withTestDb(async () => {
        const post = await publish("dated");
        const updated = dataOf<Saved>(
          await updatePost({
            ...validInput,
            id: post.id,
            slug: "dated",
            publishedAt: "2022-11-03",
          }),
        );
        expect(updated.publishedAt!.toISOString()).toBe("2022-11-03T12:00:00.000Z");

        await setPostStatus(post.id, "draft");
        const republished = dataOf<Saved>(await setPostStatus(post.id, "published"));
        expect(republished.publishedAt!.toISOString()).toBe("2022-11-03T12:00:00.000Z");
      }));

    it("keeps the exact publishedAt when a save resubmits the unchanged day", () =>
      withTestDb(async (db) => {
        const post = await publish("same-day");
        const lateEvening = new Date("2024-03-09T23:30:00.000Z");
        await db.update(posts).set({ publishedAt: lateEvening }).where(eq(posts.id, post.id));

        const unchanged = dataOf<Saved>(
          await updatePost({
            ...validInput,
            id: post.id,
            slug: "same-day",
            publishedAt: "2024-03-09",
          }),
        );
        expect(unchanged.publishedAt).toEqual(lateEvening);

        const moved = dataOf<Saved>(
          await updatePost({
            ...validInput,
            id: post.id,
            slug: "same-day",
            publishedAt: "2024-03-10",
          }),
        );
        expect(moved.publishedAt!.toISOString()).toBe("2024-03-10T12:00:00.000Z");
      }));

    it("saves and loads a body with leading spaces unchanged", () =>
      withTestDb(async () => {
        const body = "    indented code\n\nafter";
        const post = await createInRepo(repoInput());
        await updatePost({ ...validInput, id: post.id, body });
        expect((await findPost(post.id))!.body).toBe(body);
      }));

    it("keeps the stored publishedAt when the form sends no date", () =>
      withTestDb(async () => {
        const post = await publish("undated");
        const updated = dataOf<Saved>(
          await updatePost({ ...validInput, id: post.id, slug: "undated", publishedAt: "" }),
        );
        expect(updated.publishedAt).toEqual(post.publishedAt);
      }));

    it("rejects an impossible date", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        const result = await updatePost({ ...validInput, id: post.id, publishedAt: "2024-02-30" });
        expect(fieldErrorsOf(result).publishedAt).toEqual([
          "Enter a valid publish date (YYYY-MM-DD)",
        ]);
      }));
  });

  describe("setPostStatus", () => {
    it("publishes a complete draft, sets publishedAt and revalidates", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        const published = dataOf<Saved>(await setPostStatus(post.id, "published"));
        expect(published).toMatchObject({ status: "published" });
        expect(published.publishedAt).toBeInstanceOf(Date);
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("refuses to publish and names every missing field", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput({ excerpt: "", body: "" }));
        const result = await setPostStatus(post.id, "published");

        expect(result).toEqual({
          success: false,
          error: "Add an excerpt and a body before publishing",
          fieldErrors: {
            excerpt: ["Excerpt is required to publish"],
            body: ["Body is required to publish"],
          },
        });
        expect((await findPost(post.id))!.status).toBe("draft");
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("treats a whitespace-only body as missing and names a lone field", () =>
      withTestDb(async (db) => {
        const post = await createInRepo(repoInput());
        await db.update(posts).set({ body: "  \n " });
        const result = await setPostStatus(post.id, "published");
        expect(result).toMatchObject({ error: "Add a body before publishing" });
      }));

    it("always lets the Owner unpublish, even an incomplete post", () =>
      withTestDb(async (db) => {
        const post = await publish("hide-me");
        await db.update(posts).set({ excerpt: "" });
        const result = await setPostStatus(post.id, "draft");
        expect(dataOf<Saved>(result).status).toBe("draft");
      }));

    it("rejects an invalid id, an invalid status and an unknown post", () =>
      withTestDb(async () => {
        expect((await setPostStatus("nope", "published")).success).toBe(false);
        expect(await setPostStatus(MISSING, "archived")).toEqual({
          success: false,
          error: "Invalid status",
        });
        expect(await setPostStatus(MISSING, "published")).toEqual({
          success: false,
          error: "Post not found",
        });
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("returns a generic failure when something throws", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        revalidatePath.mockImplementation(() => {
          throw new Error("boom");
        });
        expect(await setPostStatus(post.id, "published")).toEqual({
          success: false,
          error: "Something went wrong. Please try again.",
        });
      }));
  });

  describe("deletePost", () => {
    it("deletes the post and its reactions, then revalidates", () =>
      withTestDb(async (db) => {
        const post = await publish("bye");
        await react(db, post.id);

        expect(dataOf(await deletePost(post.id))).toBeUndefined();

        expect(await snapshot(db)).toEqual({ posts: [], reactions: [] });
        expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
      }));

    it("rejects an invalid id", () =>
      withTestDb(async () => {
        expect((await deletePost("nope")).success).toBe(false);
        expect(revalidatePath).not.toHaveBeenCalled();
      }));

    it("returns a generic failure when something throws", () =>
      withTestDb(async () => {
        const post = await createInRepo(repoInput());
        revalidatePath.mockImplementation(() => {
          throw new Error("boom");
        });
        expect((await deletePost(post.id)).success).toBe(false);
      }));
  });
});
