import { expect, test } from "@playwright/test";
import { signInWith } from "./helpers/cookies";
import { deletePostsByTitle } from "./helpers/db";
import { ownerSessionCookie } from "./helpers/owner-session";

const TITLE = "E2E Launch Notes";
const PUBLIC_PATH = "/blog/e2e-launch-notes";
const EXCERPT = "What shipped in the end-to-end run.";

test.beforeEach(async ({ context }) => {
  await deletePostsByTitle(TITLE);
  await signInWith(context, await ownerSessionCookie());
});

test.afterEach(() => deletePostsByTitle(TITLE));

test("the owner drafts a post, publishes it, and visitors then see it", async ({ page }) => {
  await page.goto("/admin/posts");
  await page.getByLabel("Title", { exact: true }).fill(TITLE);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page).toHaveURL(/\/admin\/posts\/[0-9a-f-]{36}$/);

  const draftResponse = await page.request.get(PUBLIC_PATH);
  expect(draftResponse.status()).toBe(404);

  await page.getByLabel("Excerpt", { exact: true }).fill(EXCERPT);
  await page.getByLabel("Body", { exact: true }).fill("Everything works end to end.");
  await page.getByRole("button", { name: "Save post" }).click();
  await expect(page.getByText("Post saved.")).toBeVisible();

  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(`${TITLE} is published.`)).toBeVisible();

  await page.goto(PUBLIC_PATH);
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();

  await page.goto("/blog");
  await expect(page.getByRole("link", { name: new RegExp(TITLE) })).toBeVisible();
});
