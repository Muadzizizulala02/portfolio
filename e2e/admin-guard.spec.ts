import { expect, test } from "@playwright/test";
import { signInWith } from "./helpers/cookies";
import { ownerSessionCookie, strangerSessionCookie } from "./helpers/owner-session";

const PROTECTED_PATHS = ["/admin/posts", "/admin/projects", "/admin/gallery"];

for (const path of PROTECTED_PATHS) {
  test(`${path} redirects to sign-in without a session`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
    await expect(page.getByRole("heading", { name: "Admin sign-in" })).toBeVisible();
  });

  test(`${path} redirects to sign-in for a signed-in non-owner`, async ({ page, context }) => {
    await signInWith(context, await strangerSessionCookie());
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
  });
}

test("the owner session reaches the protected area", async ({ page, context }) => {
  await signInWith(context, await ownerSessionCookie());
  await page.goto("/admin/posts");
  await expect(page.getByRole("heading", { level: 1, name: "Posts" })).toBeVisible();
});
