import { expect, test } from "@playwright/test";
import { signInWith } from "./helpers/cookies";
import { deleteGalleryItemsByCaption, deleteGalleryItemsByVideoUrl } from "./helpers/db";
import { ownerSessionCookie } from "./helpers/owner-session";

const LINK = "https://youtu.be/dQw4w9WgXcQ";
const EMBED = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
const CAPTION = "E2E Gallery Clip";

// By link as well: a run that failed before captioning leaves only the link to find it by.
async function cleanUp(): Promise<void> {
  await deleteGalleryItemsByCaption(CAPTION);
  await deleteGalleryItemsByVideoUrl(LINK);
}

test.beforeEach(async ({ context }) => {
  await cleanUp();
  await signInWith(context, await ownerSessionCookie());
});

test.afterEach(cleanUp);

test("the owner adds a video link, and visitors watch it in the gallery", async ({ page }) => {
  await page.goto("/admin/gallery");
  await page.getByRole("textbox", { name: "Video link" }).fill(LINK);
  await page.getByRole("button", { name: "Add video" }).click();
  await expect(page.getByText("Video added.")).toBeVisible();

  await page.getByRole("button", { name: /^Edit Video from/ }).click();
  await page.getByLabel("Caption").fill(CAPTION);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  await page.goto("/gallery");
  const tile = page.getByRole("button", { name: CAPTION });
  await tile.click();
  const viewer = page.getByRole("dialog", { name: "Gallery viewer" });
  await expect(viewer.locator("iframe")).toHaveAttribute("src", EMBED);

  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(tile).toBeFocused();
});
