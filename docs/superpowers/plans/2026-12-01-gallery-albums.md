# Gallery Albums and Smaller Tiles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the public Gallery tiles smaller and let the Owner sort Gallery Items into Albums that Visitors can filter by.

**Architecture:** Albums live inside `src/features/gallery/` in their own `album-*` files, following the Skill Category pattern for ordering. `gallery_items` gains a nullable `album_id`. The public page reads `?album=<slug>` on the server, and the client browser is remounted per filter so no state carries over.

**Tech Stack:** Next.js 16 App Router, React 19, Drizzle + Postgres, Zod, Tailwind CSS v4, Vitest (PGlite, happy-dom), Playwright. **No new dependencies.**

**Spec:** [docs/superpowers/specs/2026-12-01-gallery-albums-design.md](../specs/2026-12-01-gallery-albums-design.md), on top of [the Gallery design](../specs/2026-12-01-gallery-design.md). Also read [GLOSSARY.md](../../../GLOSSARY.md) and [AGENTS.md](../../../AGENTS.md) (read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code).

## Global Constraints

- Domain name in code is `Album`; never `category`, `folder` or `tag`.
- `MAX_ALBUM_NAME_LENGTH = 50`. Columns: 2, then 3 from 640px, 4 from 1024px, 5 from 1280px, 6 from 1536px.
- Migrations are additive only (ADR 0002): Vercel applies them before the new build goes live.
- Server actions return `ActionResult<T>`, validate with Zod, call `requireOwner()` first and `revalidateSite()` on success; unexpected errors return `GENERIC_ERROR`.
- Immutable updates only. No `console.log`. Functions under 50 lines, files under 400 lines. Comments only for non-obvious _why_.
- Colocate tests: `*.test.ts(x)`, `*.int.test.ts` for tests that need Postgres. Component tests start with `// @vitest-environment happy-dom`. Coverage threshold is 80%. Use theme tokens, never raw Tailwind colours.
- Conventional commits, with **no AI attribution trailers or footers** (the Owner's standing rule).

## Review Focus

1. **The chosen Album is deleted** (in another tab, or just above) before an upload or link is added. The add is refused with `That album no longer exists. Choose another.`, and the dropdown falls back to `No album`. Tested in Tasks 3 and 4.
2. **A Visitor switches filters.** No tile, "Load more" offset or open viewer carries over from the previous filter. Tested in Task 5.
3. **Awkward names**: `旅行`, `!!!`, or `Japan 2026` after `Japan-2026`. Each Album is created with its own working address. Tested in Task 2.
4. **An Album is deleted or emptied while a Visitor browses it.** "Load more" adds nothing; items from outside the Album never appear. Tested in Task 5.
5. **The Owner changes the dropdown while a batch is uploading.** The whole batch goes to the Album chosen at the start. Tested in Task 4.

---

### Task 1: Smaller tiles

**Files:**

- Modify: `src/features/gallery/components/gallery-grid.tsx`, `src/app/globals.css`, `src/app/(site)/gallery/loading.tsx`
- Test: `src/features/gallery/components/gallery-grid.test.tsx`

**Interfaces:**

- `gallery-grid.tsx` exports `COLUMN_COUNTS = [2, 3, 4, 5, 6] as const`. For every count `n` it sets `--c{n}`, `--a{n}`, `--r{n}` on each item and `--h{n}` on the list.
- `globals.css`: one `@media` block each at 640, 1024, 1280 and 1536px setting `--n`, the list height and the item variables for 3, 4, 5 and 6.
- Image `sizes`: `(min-width: 1536px) 17vw, (min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw`.

- [ ] **Step 1: Write the failing tests** in `gallery-grid.test.tsx`:
  - "positions each item for every column count": with the existing three items, the third item has `--c3` `2`, `--c6` `2`, `--a6` `0`, `--r6` `0`; the list has a non-empty `--h4`, `--h5` and `--h6`.
  - "matches the stylesheet": read `src/app/globals.css`; for each count after 2 it contains `--n: <count>;`, `var(--h<count>)` and `var(--c<count>)`.
  - "asks for images no wider than a tile": the first `img` has the `sizes` string above.
- [ ] **Step 2:** Run `pnpm test src/features/gallery/components/gallery-grid.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. Compute one `layoutMasonry` result per count. Give the loading skeleton `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6`.
- [ ] **Step 4:** Run `pnpm test src/features/gallery src/app`. Expected: PASS.
- [ ] **Step 5:** Commit: `style: show smaller gallery tiles on wide screens`.

---

### Task 2: Album table, repository and item filtering

**Files:**

- Create: `src/features/gallery/album-schema.ts`, `src/features/gallery/album-repository.ts`, `drizzle/0006_albums.sql` (generated)
- Modify: `src/db/schema/gallery.ts`, `src/features/gallery/{schema,repository,view}.ts`, `tests/gallery-fixtures.ts`, and existing tests whose `GalleryView` literals need `albumId`
- Test: `src/features/gallery/album-repository.int.test.ts`; extend `repository.int.test.ts`, `view.test.ts`

**Interfaces:**

- Table `albums`: `id` uuid PK; `name` text not null, with a unique index on `lower(name)`; `slug` text not null unique; `position` integer not null default 0; `createdAt` timestamptz not null default now. `galleryItems.albumId`: nullable uuid, FK `albums` `on delete set null`, indexed.
- `album-schema.ts`:

```ts
export const MAX_ALBUM_NAME_LENGTH = 50;
export type Album = { id: string; name: string; slug: string };
export const albumNameSchema; // { name: trimmed, 1..50 }
export const albumRenameSchema; // { id: uuid, name }
export const albumIdSchema; // uuid
export const albumOrderSchema; // uuid[]
```

Messages: `Name is required`, `Names are limited to 50 characters`, `Invalid album id`.

- `album-repository.ts`:
  - `listAlbums(): Promise<Album[]>` ordered by position, then name
  - `listAlbumsWithItems(): Promise<Album[]>` same order, only those holding an item
  - `findAlbum(id: string): Promise<Album | null>`
  - `findAlbumBySlug(slug: string): Promise<Album | null>`
  - `createAlbum(name: string): Promise<Album>` appended last; slug is `slugify(name) || "album"`, then `-2`, `-3`… until free
  - `renameAlbum(id: string, name: string): Promise<Album | null>` keeps the slug
  - `deleteAlbum(id: string): Promise<void>`
  - `reorderAlbums(ids: readonly string[]): Promise<boolean>` via `reorderRows`
- `GalleryItem` and `GalleryView` gain `albumId: string | null`.
- `repository.ts`: `listGalleryPage(offset: number, albumId?: string)`; new `moveGalleryItemsToAlbum(ids: readonly string[], albumId: string | null): Promise<number>` returning how many rows changed; `updateGalleryItem` values become `{ caption: string; date: string; albumId?: string | null }`.

- [ ] **Step 1: Write the failing tests.**
  - `album-repository.int.test.ts`:
    - Albums list in creation order, then in a reordered order; `reorderAlbums` with a missing id returns `false` and changes nothing.
    - `it.each` slugs: `Japan 2026` → `japan-2026`; `旅行` → `album`; `!!!` after it → `album-2`; `Japan-2026` after `Japan 2026` → `japan-2026-2`.
    - Creating `japan` after `Japan` rejects.
    - Renaming keeps the slug; a missing id returns `null`.
    - `listAlbumsWithItems` omits an empty Album.
    - Deleting an Album leaves its item with `albumId: null`.
  - `repository.int.test.ts`: "pages only one album" (25 items in an Album plus 3 outside: offsets 0 and 24 return 24 and 1, all with that `albumId`); `listGalleryPage(0)` still returns every item; `moveGalleryItemsToAlbum` moves two of three, returns `2`, moves them back with `null`, and returns `0` for unknown ids.
  - `view.test.ts`: the view carries `albumId`.
- [ ] **Step 2:** Run `pnpm test src/features/gallery`. Expected: FAIL.
- [ ] **Step 3:** Implement, then `pnpm db:generate --name albums`. Check the SQL only creates and adds.
- [ ] **Step 4:** Run `pnpm test src/features/gallery src/db && pnpm typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add gallery albums`.

---

### Task 3: Album and item actions

**Files:**

- Create: `src/features/gallery/album-actions.ts`
- Modify: `src/features/gallery/{actions,schema}.ts`, `src/features/gallery/add-file.ts`
- Test: `src/features/gallery/album-actions.int.test.ts`; extend `actions.int.test.ts`, `add-file.test.ts`, `schema.test.ts`

**Interfaces:**

- `album-actions.ts`: `createAlbum(input: unknown)`, `renameAlbum(input: unknown)` → `ActionResult<Album>`; `deleteAlbum(id: unknown)`, `reorderAlbums(ids: unknown)` → `ActionResult<void>`. Errors: unique violation → field error `name`: `An album with this name already exists`; `Album not found`; a mismatched reorder → `The list changed. Reload and try again.`
- `schema.ts`: `galleryUploadSchema` and `galleryLinkSchema` take `albumId?: string | "" | null` → `string | null`. `galleryUpdateSchema` requires `albumId` (same values). New `galleryMoveSchema`: `{ ids: uuid[] (1..1000), albumId }`, message `Select at least one item`.
- `actions.ts`: `addGalleryUpload`, `addGalleryLink`, `editGalleryItem` store `albumId`; a missing Album fails with `That album no longer exists. Choose another.` before anything is looked up or written. New `moveGalleryItems(input: unknown): Promise<ActionResult<{ moved: number }>>`, which fails with `Gallery Item not found` when nothing moved.
- `addFileToGallery(file: File, albumId: string | null): Promise<void>`.

- [ ] **Step 1: Write the failing tests.**
  - `album-actions.int.test.ts`: each of the four actions rejects when `requireOwner` rejects; create, rename, reorder and delete work and call `revalidatePath("/", "layout")`; blank and 51-character names give `name` errors; a duplicate differing only in case gives the duplicate message on create and rename; missing id on rename and delete gives `Album not found`; a reorder with a missing id gives the mismatch message.
  - `actions.int.test.ts`: upload and link store the Album; `""` stores `null`; `it.each` of upload, link, edit and move with a missing Album return `That album no longer exists. Choose another.` and write nothing, and the link case never calls `findLinkThumbnail`; edit moves between Albums; `moveGalleryItems` returns `moved: 2`, refuses an empty `ids`, reports unknown ids, and requires the Owner. Update existing `editGalleryItem` calls to pass `albumId`.
  - `add-file.test.ts`: the chosen `albumId` reaches `addGalleryUpload`.
- [ ] **Step 2:** Run `pnpm test src/features/gallery`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `pnpm test src/features/gallery`. Expected: PASS except component tests that Task 4 updates; none should fail at runtime.
- [ ] **Step 5:** Commit: `feat: add album and move actions`.

---

### Task 4: Admin albums

**Files:**

- Create: `src/features/gallery/components/{album-select,album-manager,album-row,move-toolbar}.tsx`
- Modify: `src/features/gallery/components/{gallery-manager,gallery-uploader,gallery-link-form,gallery-admin-item}.tsx`, `src/app/admin/(protected)/gallery/page.tsx`
- Test: `src/features/gallery/components/album-manager.test.tsx`; extend `gallery-manager.test.tsx`

**Interfaces:**

- Consumes: Task 3 actions, `SortableList`, `useReorder`, `RowActions`, `useRunAction`, `useActionSubmit`, `FormField`.
- `<AlbumSelect id? name? albums value? defaultValue? onChange? />`: a `<select>` whose first option is `No album` with value `""`.
- `<AlbumManager albums={Album[]} onNotice={(message: string) => void} />`: field `New album name`, button `Add album`; list labelled `Albums`; each row has `Edit <name>` (field `Album name`, `Save`, `Cancel`) and `Delete <name>` with confirmation. Notices `Album added.`, `Saved <name>.`, `Deleted <name>.`
- `<GalleryManager items albums />`: owns the Album chosen for new items (label `Album`), passing it to `GalleryUploader` and `GalleryLinkForm` as `albumId: string | null`. A chosen Album that is no longer in `albums` counts as `No album`.
- Each admin item has a checkbox `Select <alt>`, shows its Album name, and its edit form has an `Album` dropdown.
- `<MoveToolbar>` shows when something is selected: `<n> selected`, dropdown `Move to`, button `Move`. Success clears the selection with notice `Moved <n> items to <album name or "No album">.` (`1 item` when one). Items that disappear leave the selection.

- [ ] **Step 1: Write the failing tests.**
  - `album-manager.test.tsx`: adds (calls `createAlbum({ name })`, clears the field); shows a duplicate-name field error; renames; deletes only after `Confirm delete`; `Move B up` calls `reorderAlbums` with the new order.
  - `gallery-manager.test.tsx`:
    - Files and links are added with the chosen `albumId`, and with `null` by default.
    - "keeps the album a batch started with": change the dropdown while the first file is pending; both calls receive the first Album.
    - "falls back when the chosen album disappears": rerender without it; the dropdown shows `No album` and the next add passes `null`.
    - Editing sends `albumId`.
    - Selecting two items and moving calls `moveGalleryItems({ ids, albumId })`, shows the notice and clears the checkboxes; a failure keeps the selection and shows the error.
- [ ] **Step 2:** Run `pnpm test src/features/gallery`. Expected: FAIL.
- [ ] **Step 3:** Implement. The page loads `listGalleryItems()` and `listAlbums()` together after `requireOwner()`.
- [ ] **Step 4:** Run `pnpm test src/features/gallery && pnpm typecheck && pnpm lint`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: manage albums from the dashboard`.

---

### Task 5: Public album filters

**Files:**

- Create: `src/features/gallery/components/album-filter.tsx`
- Modify: `src/app/(site)/gallery/page.tsx`, `src/app/api/gallery/route.ts`, `src/features/gallery/components/gallery-browser.tsx`
- Test: `src/features/gallery/components/album-filter.test.tsx`; extend `route.int.test.ts`, `gallery-browser.test.tsx`, `src/app/(site)/list-pages.test.tsx`

**Interfaces:**

- `<AlbumFilter albums={Album[]} selected={string | null} />` (`selected` is a slug): renders nothing without albums; otherwise `<nav aria-label="Albums">` with links `All` → `/gallery` and each name → `/gallery?album=<slug>`, `scroll={false}`, the selected one `aria-current="page"`.
- Page and `generateMetadata` take `{ searchParams: Promise<{ album?: string | string[] }> }`. The selected Album is the one in `listAlbumsWithItems()` whose slug equals a string `album`; anything else is `All`. With an Album: title `<name> · Gallery`, path `/gallery?album=<slug>`.
- The page renders `<GalleryBrowser key={slug ?? "all"} album={slug ?? null} … />`.
- `<GalleryBrowser>` fetches `/api/gallery?offset=<n>` plus `&album=<encoded slug>` when set.
- `GET /api/gallery` accepts optional `album`: resolved with `findAlbumBySlug`; an unknown slug returns `{ items: [], hasMore: false }`.

- [ ] **Step 1: Write the failing tests.**
  - `album-filter.test.tsx`: hidden with no albums; link names, hrefs and order; `aria-current` on `All` and on a selected Album.
  - `route.int.test.ts`: with `album` only that Album's items return; an unknown slug (including after deleting the Album) returns no items and `hasMore: false`; an emptied Album returns no items.
  - `gallery-browser.test.tsx`: with `album="japan-2026"` the request is `/api/gallery?offset=24&album=japan-2026`; "starts fresh when the filter changes": rerender with another `key`, items and `album` and see only the new tiles, no viewer, and the next request at the new offset.
  - `list-pages.test.tsx`: `?album=japan-2026` calls `listGalleryPage(0, <id>)` and marks the filter; an unknown slug and a repeated parameter call `listGalleryPage(0, undefined)` and mark `All`; metadata for a selected Album has the title and canonical path above. Update existing calls to pass `searchParams`.
- [ ] **Step 2:** Run `pnpm test src/features/gallery src/app`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `pnpm test && pnpm lint && pnpm typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: filter the gallery by album`.

---

### Task 6: End-to-end flow, docs and local database

**Files:**

- Create: `e2e/owner-sorts-gallery-album.spec.ts`
- Modify: `e2e/helpers/db.ts`, `e2e/owner-shares-gallery-link.spec.ts` (only if its locators now match twice), `GLOSSARY.md`, `docs/superpowers/specs/2026-12-01-gallery-design.md`

- [ ] **Step 1: Write the spec**: sign in; create Album `E2E Trip`; choose it in `Album`; add `https://vimeo.com/76979871`; visit `/gallery`, follow the filter `E2E Trip`, expect the URL `/gallery?album=e2e-trip` and one tile. Clean up the Album and item before and after (new helper `deleteAlbumsByName(name: string)`). The e2e server's GitHub stub does not cover Vimeo, so do not assert on the thumbnail.
- [ ] **Step 2:** Check tile widths in a browser against the e2e database at 375, 640, 1024, 1280, 1536 and 1920px: column counts as in Global Constraints, no overlap, no horizontal scroll.
- [ ] **Step 3:** Run `pnpm e2e`. Expected: all PASS.
- [ ] **Step 4:** Update docs. Add to `GLOSSARY.md`:

```markdown
**Album**:
An Owner-named group of Gallery Items. An item is in at most one.
_Avoid_: Category, folder, tag, collection
```

Remove `album, ` from the Gallery term's _Avoid_ line. In the Gallery design spec, replace `Albums, ` in "Not included" and link the new spec.

- [ ] **Step 5:** Run `pnpm lint && pnpm typecheck && pnpm test:cov && pnpm exec prettier --check .`. Expected: PASS.
- [ ] **Step 6:** Run `pnpm db:migrate` so the local development database has the new table. Confirm first that `DATABASE_URL` points at `127.0.0.1`. Expected: `Migrations applied.`
- [ ] **Step 7:** Commit: `docs: document gallery albums`.
