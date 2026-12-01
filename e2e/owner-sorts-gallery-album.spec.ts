import { expect, test } from "@playwright/test";
import { signInWith } from "./helpers/cookies";
import { deleteAlbumsByName, deleteGalleryItemsByVideoUrl } from "./helpers/db";
import { ownerSessionCookie } from "./helpers/owner-session";

const ALBUM = "E2E Trip";
const LINK = "https://vimeo.com/76979871";

async function cleanUp(): Promise<void> {
  await deleteGalleryItemsByVideoUrl(LINK);
  await deleteAlbumsByName(ALBUM);
}

test.beforeEach(async ({ context }) => {
  await cleanUp();
  await signInWith(context, await ownerSessionCookie());
});

test.afterEach(cleanUp);

test("the owner sorts a video into an album, and visitors filter by it", async ({ page }) => {
  await page.goto("/admin/gallery");
  await page.getByRole("textbox", { name: "New album name" }).fill(ALBUM);
  await page.getByRole("button", { name: "Add album" }).click();
  await expect(page.getByText("Album added.")).toBeVisible();

  await page.getByRole("combobox", { name: "Album", exact: true }).selectOption({ label: ALBUM });
  await page.getByRole("textbox", { name: "Video link" }).fill(LINK);
  await page.getByRole("button", { name: "Add video" }).click();
  await expect(page.getByText("Video added.")).toBeVisible();

  await page.goto("/gallery");
  const filters = page.getByRole("navigation", { name: "Albums" });
  await filters.getByRole("link", { name: ALBUM }).click();

  await expect(page).toHaveURL(/\/gallery\?album=e2e-trip$/);
  await expect(filters.getByRole("link", { name: ALBUM })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("list", { name: "Gallery items" }).getByRole("button")).toHaveCount(
    1,
  );
});
