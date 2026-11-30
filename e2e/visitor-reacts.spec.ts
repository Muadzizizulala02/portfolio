import { expect, test, type Response } from "@playwright/test";
import { clearReactionsForSeedPost, SEED_POST_SLUG } from "./helpers/db";

const fireButton = (count: number) =>
  `React with fire, ${count} ${count === 1 ? "reaction" : "reactions"}`;

const isReactionsGet = (response: Response) =>
  response.url().includes("/reactions") && response.request().method() === "GET";

test.beforeEach(clearReactionsForSeedPost);

test("a visitor reacts, keeps the reaction across a reload, then removes it", async ({ page }) => {
  const mounted = page.waitForResponse(isReactionsGet);
  await page.goto(`/blog/${SEED_POST_SLUG}`);
  await mounted;

  await page.getByRole("button", { name: fireButton(0) }).click();
  const reacted = page.getByRole("button", { name: fireButton(1) });
  await expect(reacted).toHaveAttribute("aria-pressed", "true");

  const reloaded = page.waitForResponse(isReactionsGet);
  await page.reload();
  await reloaded;
  await expect(page.getByRole("button", { name: fireButton(1) })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.getByRole("button", { name: fireButton(1) }).click();
  await expect(page.getByRole("button", { name: fireButton(0) })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByRole("status")).toHaveText("");
});
