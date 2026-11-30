# Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a self-managed Next.js Portfolio (Profile, Skills, Experience, Projects, Posts with Reactions) that runs on Vercel now and on Docker Compose later, with no code changes.

**Architecture:** One Next.js App Router app with three parts: public pages under `src/app/(site)`, an Owner-only dashboard under `src/app/admin`, and a few route handlers under `src/app/api`. Domain code lives in `src/features/<domain>/`. Each domain folder holds a Zod schema, a Drizzle repository, admin server actions and components. Infrastructure sits behind standard protocols only: Postgres via `pg`, object storage via the S3 API.

**Tech Stack:** Node 24 LTS, pnpm, latest stable Next.js (≥16) + React, TypeScript strict, Tailwind CSS v4, Drizzle ORM + `pg`, Auth.js v5 (GitHub provider, JWT sessions), `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, `sharp`, `unified`/`remark`/`rehype` + `rehype-sanitize` + `@shikijs/rehype`, `simple-icons`, `next-themes`, Zod. Tests: Vitest + `@testing-library/react`, `@testcontainers/postgresql`, `aws-sdk-client-mock`, Playwright.

**Spec:** [docs/superpowers/specs/2026-11-26-portfolio-design.md](../specs/2026-11-26-portfolio-design.md). Also read [GLOSSARY.md](../../../GLOSSARY.md) and [docs/adr/](../../adr/).

## Global Constraints

- Use domain names from GLOSSARY.md in code: `Owner`, `Visitor`, `Profile`, `Project`, `Skill`, `SkillCategory`, `Experience`, `Post`, `Reaction`. Never `admin user`, `like`, `article` or `portfolioItem`.
- No Vercel-only services (Blob, KV, Edge Config, Image Optimization). Set `images: { unoptimized: true }` in `next.config.ts` (ADR 0002).
- `next.config.ts` sets `output: "standalone"`.
- Reaction emoji set, fixed in code: `thumbsup 👍`, `heart ❤️`, `fire 🔥`, `tada 🎉`, `thinking 🤔`.
- Image variant widths: `[320, 640, 1280, 1920]`, encoded as WebP, never upscaled. Allowed image types: `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`, max 15 MB. Allowed file types: `application/pdf`, max 10 MB.
- GitHub data cache: `revalidate: 21600` (6 h).
- Reaction rate limit: 30 requests per IP per 60-second fixed window.
- Read time = `ceil(words / 200)`, minimum 1 minute.
- Slug regex: `^[a-z0-9]+(?:-[a-z0-9]+)*$`.
- Route handlers return `ApiResponse<T> = { success: boolean; data?: T; error?: string }`. Server actions return `ActionResult<T> = { success: true; data: T } | { success: false; error: string; fieldErrors?: Record<string, string[]> }`.
- Validate every input with Zod. Every admin server action calls `requireOwner()` first. Never rely on middleware/proxy alone for auth.
- Immutable updates only. No `console.log`. Functions under 50 lines, files under 400 lines (800 hard max). Comments only for non-obvious _why_.
- Colocate tests: `*.test.ts(x)` for unit tests, `*.int.test.ts` for tests that need Postgres. E2E tests live in `e2e/`. Coverage threshold is 80% for lines, branches, functions and statements.
- Commits use conventional format (`feat:`, `fix:`, `chore:`, `test:`, `ci:`, `docs:`), with **no AI attribution trailers or footers**. That's the Owner's standing rule and it overrides any default.
- Env variables, all validated in `src/env.ts`: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `OWNER_GITHUB_ID`, `S3_ENDPOINT`, `S3_REGION` (default `auto`), `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `PUBLIC_MEDIA_BASE_URL`, `GITHUB_TOKEN`, `GITHUB_USERNAME`, `SITE_URL`.

## Review Focus

1. **The Owner uploads an unsupported or oversized image** (an iPhone HEIC, or a 25 MB PNG). Expect a clear error naming the allowed types and limit, and no partial objects left in storage. Tested in Task 5.
2. **GitHub is down, rate-limited, or a repo was renamed or deleted.** Expect Project and Home pages to render without stats or the graph, with no error page. Tested in Task 12.
3. **A Visitor has cookies disabled.** Expect a reaction POST without a visitor cookie to be rejected with 400 and no count change, instead of a new phantom Visitor being created on every click. Tested in Task 11.
4. **Someone opens a Draft Post or Project by its URL, or reacts to a Draft Post.** Expect a 404 for the page and a 404 from the reactions API. Tested in Tasks 9, 10 and 11.
5. **A Visitor double-clicks a reaction, or two tabs race.** Expect the request to set a desired state (idempotent), so the end state is consistent and no unique-violation 500 occurs. Tested in Task 11.

---

### Task 1: Scaffold, env validation and test harness

**Files:**

- Create: the Next.js app via `pnpm create next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm`
- Create: `src/env.ts`, `src/env.test.ts`, `vitest.config.ts`, `.prettierrc`, `.env.example`, `.gitignore` additions (`.env*` except `.env.example`)
- Modify: `next.config.ts` (`output: "standalone"`, `images.unoptimized: true`), `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`), `package.json` scripts

**Interfaces:**

- Produces: `env` (a typed, frozen object with every variable from Global Constraints), and `parseEnv(source: Record<string, string | undefined>): Env`, which throws listing the names of missing or invalid variables.
- Scripts: `dev`, `build`, `start`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:cov` (`vitest run --coverage`), `e2e` (`playwright test`).

- [ ] **Step 1:** `git init`, run the scaffold command, then commit the untouched scaffold: `chore: scaffold next.js app`.
- [ ] **Step 2: Write the failing test** in `src/env.test.ts`:

```ts
it("parses a complete env and defaults S3_REGION to auto", () => {
  const env = parseEnv(validSource);
  expect(env.S3_REGION).toBe("auto");
  expect(Object.isFrozen(env)).toBe(true);
});
it("throws naming every missing variable", () => {
  expect(() => parseEnv({})).toThrow(/DATABASE_URL[\s\S]*OWNER_GITHUB_ID/);
});
it("rejects a non-numeric OWNER_GITHUB_ID", () => {
  expect(() => parseEnv({ ...validSource, OWNER_GITHUB_ID: "octocat" })).toThrow(/OWNER_GITHUB_ID/);
});
```

- [ ] **Step 3:** Run `pnpm test src/env.test.ts`. Expected: FAIL, `parseEnv` is not defined.
- [ ] **Step 4:** Implement `parseEnv` with a Zod object. URLs use `z.string().url()`, and `OWNER_GITHUB_ID` uses `z.string().regex(/^\d+$/)`. Export `env = parseEnv(process.env)` lazily through a getter, so `next build` doesn't fail when build-time-only variables are absent. Configure Vitest with `environment: "node"` (jsdom per file via a `// @vitest-environment jsdom` pragma), the `@/` alias, and v8 coverage with 80% thresholds that exclude `src/app/**/page.tsx`, `layout.tsx` and config files.
- [ ] **Step 5:** Run `pnpm test && pnpm lint && pnpm typecheck`. Expected: all pass.
- [ ] **Step 6:** Commit: `feat: add validated env config and test harness`.

---

### Task 2: Database schema, migrations and test database

**Files:**

- Create: `drizzle.config.ts`, `src/db/client.ts`, `src/db/schema/{media,profile,skills,experience,projects,posts,reactions,rate-limits,index}.ts`, `drizzle/` (generated), `scripts/migrate.mjs`, `tests/test-db.ts`, `src/db/schema.int.test.ts`, `compose.yaml` (only the `db` service at this stage)

**Interfaces:**

- Produces `db` (a Drizzle `NodePgDatabase<typeof schema>`) from `src/db/client.ts`, with one `pg.Pool` per process.
- Produces tables (all ids are `uuid().defaultRandom()`, all timestamps are `timestamptz`):
  - `media`: `id`, `kind` (`"image" | "file"`), `key` (the storage prefix), `contentType`, `bytes`, `width?`, `height?`, `variantWidths` (`integer[]`), `alt` (default `""`), `createdAt`
  - `profile`: `id` (`integer`, check `= 1`), `name`, `headline`, `bio`, `currentFocus`, `contactEmail`, `avatarMediaId?`, `resumeMediaId?`, `updatedAt`
  - `socialLinks`: `id`, `platform` (Simple Icons slug), `label`, `url`, `position`
  - `skillCategories`: `id`, `name` (unique), `position`
  - `skills`: `id`, `categoryId` (FK `on delete restrict`), `name`, `iconSlug?`, `iconMediaId?`, `url?`, `note?`, `position`
  - `experiences`: `id`, `company`, `companyUrl?`, `logoMediaId?`, `role`, `startDate` (`date`), `endDate?` (`date`), `description`
  - `projects`: `id`, `slug` (unique), `title`, `tagline`, `thumbnailMediaId?`, `githubRepo?` (`owner/name`), `liveUrl?`, `demoVideoUrl?`, `body?`, `status` (`"draft" | "published"`), `featured`, `position`, `publishedAt?`, `createdAt`, `updatedAt`
  - `projectSkills`: PK `(projectId, skillId)`, both FKs `on delete cascade`
  - `projectScreenshots`: `id`, `projectId` (cascade), `mediaId`, `caption` (default `""`), `position`
  - `posts`: `id`, `slug` (unique), `title`, `excerpt`, `coverMediaId?`, `body`, `status`, `publishedAt?`, `createdAt`, `updatedAt`
  - `reactions`: PK `(postId, visitorId, emoji)`, `postId` FK cascade, `visitorId` (`uuid`), `emoji` (a pg enum of the five keys), `createdAt`
  - `rateLimits`: PK `(key, windowStart)`, `count`
- Produces `withTestDb(fn: (db) => Promise<void>)` in `tests/test-db.ts`. It starts one `PostgreSqlContainer("postgres:17-alpine")` per test file, runs the migrations, and truncates all tables between tests.

- [ ] **Step 1:** Add a `db` service to `compose.yaml` (`postgres:17-alpine`, named volume `pgdata`, a `pg_isready` healthcheck, port `5432` bound to `127.0.0.1` only).
- [ ] **Step 2: Write the failing test** in `src/db/schema.int.test.ts`:

```ts
it("rejects a second profile row", ...)            // insert id=2 → throws check violation
it("rejects duplicate project slugs", ...)         // second insert same slug → throws unique violation
it("cascades reactions when a post is deleted", ...) // delete post → reactions count 0
it("blocks deleting a skill category that has skills", ...) // → throws FK violation
```

- [ ] **Step 3:** Run `pnpm test src/db`. Expected: FAIL, the schema modules are missing.
- [ ] **Step 4:** Write the schema modules, then run `pnpm drizzle-kit generate` to produce `drizzle/0000_*.sql`. Write `scripts/migrate.mjs` as plain JS (no build step, so it runs both in the Docker image and in the Vercel build) using `drizzle-orm/node-postgres/migrator` with `migrationsFolder: "drizzle"`. Add the scripts `db:generate` and `db:migrate`.
- [ ] **Step 5:** Run `pnpm test src/db`. Expected: 4 passing.
- [ ] **Step 6:** Commit: `feat: add database schema and migrations`.

---

### Task 3: Docker image, Compose stack and CI

**Files:**

- Create: `Dockerfile`, `.dockerignore`, `Caddyfile`, `docker/backup.sh`, `src/db/health.ts`, `src/db/health.int.test.ts`, `src/app/api/health/route.ts`, `.github/workflows/ci.yml`
- Modify: `compose.yaml`

**Interfaces:**

- Produces `checkDatabase(db): Promise<boolean>` in `src/db/health.ts` (`select 1` with a 2-second timeout, returning `false` on any error). It's injectable so it can be tested.
- Produces `GET /api/health` → `200 { success: true, data: { db: "ok" } }`, or `503 { success: false, error: "database unreachable" }`.
- Image: `ghcr.io/<owner>/portfolio:<sha>` and `:latest`. It listens on `3000` as the non-root `node` user, and its default command is `node server.js`. `scripts/migrate.mjs` and `drizzle/` are copied into it.

- [ ] **Step 1: Write the failing test:** with `withTestDb`, `checkDatabase(db)` returns `true`. With a Drizzle instance on a pool pointed at a closed port, it returns `false`.
- [ ] **Step 2:** Run it. Expected: FAIL. Then implement `checkDatabase` and the route, and run it again. Expected: PASS.
- [ ] **Step 3:** Write a multi-stage `Dockerfile` on `node:24-alpine`: `deps` (pnpm via corepack, `pnpm install --frozen-lockfile`), `build` (`pnpm build`), and `runner` (copies `.next/standalone`, `.next/static`, `public`, `drizzle`, `scripts/migrate.mjs` and its `node_modules` deps, then `USER node`).
- [ ] **Step 4:** Extend `compose.yaml`:
  - `migrate`: same image, `command: node scripts/migrate.mjs`, depends on `db` being healthy, `restart: "no"`.
  - `app`: depends on `migrate` completing successfully, `env_file: .env`, not published to the host.
  - `caddy`: `caddy:2-alpine`, ports `80/443`, `Caddyfile` = `{$SITE_DOMAIN} { reverse_proxy app:3000 }`, volumes `caddy_data` and `caddy_config`.
  - `backup`: `postgres:17-alpine` running `docker/backup.sh`, which loops `pg_dump -Fc` once every 24 h into volume `backups` and deletes dumps older than 14 days with `find -mtime +14 -delete`.
  - Put `app`, `migrate`, `caddy` and `backup` under `profiles: ["prod"]`, so `docker compose up db` stays the local-dev command.
- [ ] **Step 5: Verify locally:** run `docker compose --profile prod up -d --build` with `SITE_DOMAIN=localhost`, then `curl -k https://localhost/api/health`. Expected: `{"success":true,"data":{"db":"ok"}}`. Tear down with `docker compose --profile prod down`.
- [ ] **Step 6:** Write `ci.yml`. On push and pull request, it runs `pnpm install`, `lint`, `typecheck`, `test:cov` (the Ubuntu runner has Docker for Testcontainers), and `docker build`. On `main` only, it logs in to GHCR with `GITHUB_TOKEN` and pushes the `sha` and `latest` tags (`permissions: packages: write`).
- [ ] **Step 7:** Commit: `ci: add docker image, compose stack and ci pipeline`.

---

### Task 4: Owner authentication

**Files:**

- Create: `src/lib/auth/config.ts`, `src/lib/auth/owner.ts`, `src/lib/auth/owner.test.ts`, `src/app/api/auth/[...nextauth]/route.ts`, `src/app/admin/(protected)/layout.tsx`, `src/app/admin/(protected)/page.tsx`, `src/app/admin/sign-in/page.tsx`
- Every admin page in later tasks lives under `src/app/admin/(protected)/`. The sign-in page stays outside that group so it isn't guarded.

**Interfaces:**

- Produces `isOwner(githubId: string | number | undefined, ownerId: string): boolean`.
- Produces `requireOwner(): Promise<OwnerSession>`, which redirects to `/admin/sign-in` when no Owner session exists. `OwnerSession = { githubId: string; name: string; image?: string }`.
- Produces `auth`, `signIn` and `signOut` from Auth.js. The `signIn` callback returns `isOwner(profile.id, env.OWNER_GITHUB_ID)`. The `jwt` callback stores `githubId`.

- [ ] **Step 1: Write the failing test:**

```ts
it("accepts the owner id as number or string", () => {
  expect(isOwner(12345, "12345")).toBe(true);
  expect(isOwner("12345", "12345")).toBe(true);
});
it("rejects any other or missing id", () => {
  expect(isOwner(99, "12345")).toBe(false);
  expect(isOwner(undefined, "12345")).toBe(false);
});
it("requireOwner redirects when the session is not the owner", ...) // mock auth() → session with githubId "99" → expect redirect("/admin/sign-in")
```

- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement. `requireOwner` re-checks `isOwner` against the session's `githubId` rather than trusting that a session exists. `admin/(protected)/layout.tsx` calls `requireOwner()`.
- [ ] **Step 4:** Run `pnpm test src/lib/auth`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add owner-only github authentication`.

---

### Task 5: Object storage and media

**Files:**

- Create: `src/lib/storage/types.ts`, `src/lib/storage/index.ts`, `src/lib/storage/s3.ts`, `src/lib/storage/s3.test.ts`, `src/lib/storage/memory.ts`, `src/features/media/{schema,repository,process-image,actions}.ts`, `src/features/media/process-image.test.ts`, `src/features/media/actions.int.test.ts`, `src/features/media/components/{media-image,media-upload}.tsx`

**Interfaces:**

- Produces this interface:

```ts
interface ObjectStorage {
  createUploadUrl(key: string, contentType: string, bytes: number): Promise<string>;
  get(key: string): Promise<Buffer>;
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
}
```

`s3Storage(env)` is the R2 implementation. `memoryStorage()` is for tests. `getStorage(): ObjectStorage` in `src/lib/storage/index.ts` is the only place that picks one: memory when `E2E=1`, S3 otherwise. Media actions call `getStorage()`, never an adapter directly.

- Produces `type Media = typeof media.$inferSelect`, which all later tasks use.
- Produces `requestUpload(input: { kind: "image" | "file"; contentType: string; bytes: number }): Promise<ActionResult<{ mediaId: string; uploadUrl: string }>>`, which validates the type and size limits from Global Constraints. Keys are `media/<mediaId>/original`.
- Produces `finalizeUpload(mediaId: string, alt?: string): Promise<ActionResult<Media>>`. For images, it reads the original, writes `media/<mediaId>/<w>.webp` for each allowed width ≤ the original width (always at least the original width when it's below 320), and records `width`, `height` and `variantWidths`.
- Produces `processImage(input: Buffer): Promise<{ width: number; height: number; variants: { width: number; body: Buffer }[] }>`.
- Produces `mediaUrl(media: Media, width?: number): string` and `<MediaImage media sizes alt? className? />` (a plain `<img>` with `srcset` built from `PUBLIC_MEDIA_BASE_URL`), plus `<MediaUpload kind onUploaded(media) />` (a client component: request → `PUT` to the presigned URL → finalize).

- [ ] **Step 1: Write the failing tests:**

```ts
// process-image.test.ts
it("creates only widths not exceeding the original", async () => {
  const out = await processImage(await solidPng(1000, 500));
  expect(out.variants.map(v => v.width)).toEqual([320, 640]);
});
it("keeps a tiny image at its own width", ...)        // 200px → [200]
// actions.int.test.ts (memoryStorage + withTestDb + mocked requireOwner)
it("rejects image/heic naming the allowed types", ...) // error matches /jpeg.*png.*webp.*avif.*gif/
it("rejects a 16 MB image and a 11 MB pdf", ...)
it("finalizes an image into a media row with variant widths", ...)
it("deletes stored objects when processing fails", ...) // corrupt bytes → error + deletePrefix called
// s3.test.ts (aws-sdk-client-mock)
it("presigns PUT with content type and length", ...)
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. `s3Storage` uses `forcePathStyle: true` so the same code works with R2 and with a future self-hosted S3. Use `sharp(input).rotate()` so EXIF orientation is applied before resizing.
- [ ] **Step 4:** Run `pnpm test src/lib/storage src/features/media`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add s3 storage and image upload pipeline`.

---

### Task 6: Content primitives (slug, markdown, read time, icons)

**Files:**

- Create: `src/lib/slug.ts`, `src/lib/markdown.ts`, `src/lib/read-time.ts`, `src/lib/icons.ts`, plus a `*.test.ts` for each, and `src/components/markdown-body.tsx`

**Interfaces:**

- Produces `slugify(title: string): string`, `isValidSlug(s: string): boolean`, and `slugSchema` (Zod).
- Produces `renderMarkdown(md: string): Promise<string>`. The pipeline is `remark-parse → remark-gfm → remark-rehype → rehype-sanitize → @shikijs/rehype (themes github-dark/github-light) → rehype-stringify`.
- Produces `readTimeMinutes(md: string): number`.
- Produces `searchIcons(query: string, limit = 20): { slug: string; title: string; hex: string }[]`, `iconSvgPath(slug: string): string | null`, and `<SimpleIcon slug className? />`.

- [ ] **Step 1: Write the failing tests:**

````ts
expect(slugify("Hello, Wörld!  Next.js 16")).toBe("hello-world-next-js-16");
expect(isValidSlug("-bad-")).toBe(false);
expect(await renderMarkdown("<script>alert(1)</script>**hi**")).not.toContain("<script");
expect(await renderMarkdown("```ts\nconst a = 1\n```")).toContain("shiki");
expect(readTimeMinutes("")).toBe(1);
expect(readTimeMinutes("word ".repeat(401))).toBe(3);
expect(searchIcons("react").map((i) => i.slug)).toContain("react");
expect(searchIcons("").length).toBe(0);
expect(iconSvgPath("not-a-real-icon")).toBeNull();
````

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. Sanitize must run **before** Shiki, because Shiki emits inline `style` attributes that the sanitizer would strip. `slugify` uses `normalize("NFKD")` and strips diacritics. `icons.ts` must only be imported server-side; the admin picker calls it through a server action.
- [ ] **Step 4:** Run `pnpm test src/lib`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add slug, markdown, read time and icon utilities`.

---

### Task 7: Admin shell, Profile and social links

**Files:**

- Create: `src/features/profile/{schema,repository,actions}.ts`, `src/features/profile/repository.int.test.ts`, `src/features/profile/schema.test.ts`, `src/features/profile/components/{profile-form,social-links-editor,icon-picker}.tsx`, `src/components/admin/{admin-nav,sortable-list,form-field,markdown-editor}.tsx`, `src/app/admin/(protected)/profile/page.tsx`, `src/lib/reorder.ts`, `src/lib/reorder.test.ts`
- Modify: `src/app/admin/(protected)/layout.tsx` (navigation for Profile, Skills, Experience, Projects, Posts, and sign-out)

**Interfaces:**

- Produces `getProfile(): Promise<Profile | null>` and `upsertProfile(input: ProfileInput): Promise<Profile>` (always `id = 1`).
- Produces `listSocialLinks(): Promise<SocialLink[]>` (ordered by `position`), `saveSocialLinks(links: SocialLinkInput[]): Promise<SocialLink[]>` (replaces the whole list in one transaction, with `position` = array index), and the `searchIconsAction(query)` server action.
- Produces `reorder<T extends { id: string }>(items: readonly T[], fromIndex: number, toIndex: number): T[]`, which returns a new array.
- Produces `<MarkdownEditor name defaultValue />`: a textarea plus a preview pane that calls the `previewMarkdown(md)` server action, debounced at 300 ms.
- Produces `<SortableList items renderItem onReorder />`, using up/down buttons for keyboard accessibility (no drag library).
- Every action calls `requireOwner()`, validates with Zod, and calls `revalidatePath("/", "layout")` on success.

- [ ] **Step 1: Write the failing tests:**

```ts
it("upsertProfile creates then updates the single row", ...) // two calls → one row, second values win
it("saveSocialLinks replaces the list and orders by input index", ...)
it("rejects a non-email contactEmail and a non-https social url", ...) // schema.test.ts
expect(reorder(["a","b","c"].map(id => ({ id })), 0, 2).map(x => x.id)).toEqual(["b","c","a"]);
it("does not mutate the input array", ...)
it("profile actions reject a non-owner", ...) // requireOwner mocked to throw → action never writes
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement the repository, actions and forms. The forms use `useActionState` and render `fieldErrors` under their fields. Avatar and résumé use `<MediaUpload>` from Task 5.
- [ ] **Step 4:** Run `pnpm test src/features/profile src/lib/reorder.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add admin shell and profile management`.

---

### Task 8: Skills, Skill Categories and Experience

**Files:**

- Create: `src/features/skills/{schema,repository,actions}.ts`, `src/features/skills/repository.int.test.ts`, `src/features/skills/components/{category-form,skill-form}.tsx`, `src/app/admin/(protected)/skills/page.tsx`
- Create: `src/features/experience/{schema,repository,actions}.ts`, `src/features/experience/repository.int.test.ts`, `src/features/experience/components/experience-form.tsx`, `src/app/admin/(protected)/experience/page.tsx`

**Interfaces:**

- Produces `listSkillsByCategory(): Promise<{ category: SkillCategory; skills: Skill[] }[]>`, plus `createCategory`, `renameCategory`, `deleteCategory(id): Promise<ActionResult<void>>`, `reorderCategories(ids: string[])`, `createSkill`, `updateSkill`, `deleteSkill` and `reorderSkills(categoryId, ids)`.
- Produces `listExperiences(): Promise<Experience[]>`, ordered by `endDate desc nulls first, startDate desc`, plus `createExperience`, `updateExperience` and `deleteExperience`.
- Validation: a Skill has an `iconSlug` or an `iconMediaId` or neither, never both. An Experience's `endDate` must be ≥ `startDate`.

- [ ] **Step 1: Write the failing tests:**

```ts
it("deleteCategory refuses while skills exist, naming the count", ...) // error === "Move or delete the 3 skills in Frameworks first"
it("lists categories and skills in position order", ...)
it("rejects a skill with both iconSlug and iconMediaId", ...)
it("lists current roles first, then by start date descending", ...)
it("rejects an experience ending before it starts", ...)
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. `deleteCategory` counts skills first and returns the error above, rather than surfacing the FK violation. Forms reuse `<SortableList>`, `<IconPicker>` and `<MediaUpload>`.
- [ ] **Step 4:** Run `pnpm test src/features/skills src/features/experience`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add skills and experience management`.

---

### Task 9: Projects

**Files:**

- Create: `src/features/projects/{schema,repository,actions,video-embed,github-repo}.ts`, plus tests `video-embed.test.ts`, `github-repo.test.ts`, `schema.test.ts`, `repository.int.test.ts`, `src/features/projects/components/{project-form,screenshot-editor,skill-multiselect}.tsx`, `src/app/admin/(protected)/projects/page.tsx`, `src/app/admin/(protected)/projects/[id]/page.tsx`

**Interfaces:**

- Produces `toEmbedUrl(url: string): string | null`, supporting `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/` (→ `https://www.youtube-nocookie.com/embed/<id>`), `vimeo.com/<id>` (→ `https://player.vimeo.com/video/<id>`) and `loom.com/share/<id>` (→ `https://www.loom.com/embed/<id>`).
- Produces `parseGithubRepo(input: string): string | null`, which accepts `owner/name` or any `https://github.com/owner/name[...]` and returns `owner/name`.
- Produces `listPublishedProjects(opts?: { featuredOnly?: boolean }): Promise<ProjectCard[]>`, `getPublishedProject(slug): Promise<ProjectDetail | null>`, `listAllProjects(): Promise<ProjectCard[]>` (admin) and `getProjectForEdit(id)`.
- Produces `createProject`, `updateProject`, `deleteProject`, `reorderProjects(ids)` and `setProjectStatus(id, status)`. The first publish sets `publishedAt`.
- `ProjectCard = { id, slug, title, tagline, thumbnail: Media | null, featured, status, skills: Pick<Skill, "id" | "name" | "iconSlug">[] }`. `ProjectDetail = ProjectCard & { githubRepo, liveUrl, demoEmbedUrl: string | null, bodyHtml: string | null, screenshots: { media: Media; caption: string }[] }`.

- [ ] **Step 1: Write the failing tests:**

```ts
expect(toEmbedUrl("https://youtu.be/dQw4w9WgXcQ?t=5")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
expect(toEmbedUrl("https://example.com/video.mp4")).toBeNull();
expect(parseGithubRepo("https://github.com/vercel/next.js/tree/canary")).toBe("vercel/next.js");
expect(parseGithubRepo("not a repo")).toBeNull();
it("schema rejects an unsupported demo video url", ...)
it("getPublishedProject returns null for a draft", ...)                 // Review Focus #4
it("listPublishedProjects({ featuredOnly }) returns only featured published, in position order", ...)
it("first publish sets publishedAt; republish keeps it", ...)
it("saves tech stack skills and screenshots in order", ...)
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. Store `demoVideoUrl` as entered and compute `demoEmbedUrl` when reading. `slug` defaults to `slugify(title)` and stays editable.
- [ ] **Step 4:** Run `pnpm test src/features/projects`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add project management`.

---

### Task 10: Posts

**Files:**

- Create: `src/features/posts/{schema,repository,actions}.ts`, `src/features/posts/repository.int.test.ts`, `src/features/posts/schema.test.ts`, `src/features/posts/components/post-form.tsx`, `src/app/admin/(protected)/posts/page.tsx`, `src/app/admin/(protected)/posts/[id]/page.tsx`

**Interfaces:**

- Produces `listPublishedPosts(): Promise<PostCard[]>` (ordered by `publishedAt desc`), `getPublishedPost(slug): Promise<PostDetail | null>`, `listAllPosts()`, `getPostForEdit(id)`, `createPost`, `updatePost`, `deletePost` and `setPostStatus(id, status)`.
- `PostCard = { id, slug, title, excerpt, cover: Media | null, publishedAt: Date, readTimeMinutes: number }`. `PostDetail = PostCard & { bodyHtml: string }`.
- The first publish sets `publishedAt = now()` unless the Owner supplied one. The admin form can edit `publishedAt` once it's set.

- [ ] **Step 1: Write the failing tests:**

```ts
it("getPublishedPost returns null for a draft slug", ...)      // Review Focus #4
it("unpublishing keeps reactions; deleting removes them", ...)
it("first publish sets publishedAt; owner-edited publishedAt is kept on republish", ...)
it("lists published posts newest first with read time", ...)
it("rejects a duplicate slug with a field error, not a 500", ...) // fieldErrors.slug === ["Slug already in use"]
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement using `renderMarkdown`, `readTimeMinutes` and `<MarkdownEditor>`. Detect a unique violation on slug by pg error code `23505` and map it to the field error.
- [ ] **Step 4:** Run `pnpm test src/features/posts`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add post management`.

---

### Task 11: Reactions and rate limiting

**Files:**

- Create: `src/lib/rate-limit.ts`, `src/lib/rate-limit.int.test.ts`, `src/lib/client-ip.ts`, `src/lib/client-ip.test.ts`, `src/features/reactions/{emoji,schema,repository,visitor}.ts`, `src/features/reactions/repository.int.test.ts`, `src/app/api/posts/[slug]/reactions/route.ts`, `src/app/api/posts/[slug]/reactions/route.int.test.ts`, `src/features/reactions/components/reaction-bar.tsx`, `src/features/reactions/components/reaction-bar.test.tsx`

**Interfaces:**

- Produces `EMOJI = { thumbsup: "👍", heart: "❤️", fire: "🔥", tada: "🎉", thinking: "🤔" } as const` and `type Emoji = keyof typeof EMOJI`.
- Produces `hitRateLimit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; remaining: number }>`. It's a single `insert … on conflict (key, window_start) do update set count = count + 1 returning count`, and it deletes that key's rows older than one window.
- Produces `clientIp(headers: Headers): string`: the first `x-forwarded-for` entry, falling back to `"unknown"`. Rate-limit keys are `react:<sha256(ip + AUTH_SECRET)>`, so raw IPs are never stored.
- Produces `getReactionSummary(postId, visitorId?): Promise<ReactionSummary>` and `setReaction(postId, visitorId, emoji, active: boolean): Promise<ReactionSummary>`. `ReactionSummary = { counts: Record<Emoji, number>; mine: Emoji[] }`, with all five keys always present.
- Visitor cookie: `vid`, a UUID, `httpOnly`, `sameSite: "lax"`, `secure` in production, max-age 1 year. Only `GET` issues it.
- Route:
  - `GET /api/posts/:slug/reactions` → `ApiResponse<ReactionSummary>` (sets `vid` if missing).
  - `POST` with body `{ emoji: Emoji; active: boolean }` → `ApiResponse<ReactionSummary>`.
  - Errors: `400` (bad body or missing `vid`), `403` (an `Origin` that doesn't match `SITE_URL`), `404` (no published Post), `429` (rate limited).
- Produces `<ReactionBar slug initial={ReactionSummary} />`, a client component with an optimistic update that rolls back on a non-2xx response.

- [ ] **Step 1: Write the failing tests:**

```ts
it("setReaction is idempotent: same request twice → count 1", ...)      // Review Focus #5
it("withdrawing a reaction the visitor never gave is a no-op", ...)
it("summary always has all five emoji keys", ...)
it("POST without vid cookie → 400 and no row written", ...)             // Review Focus #3
it("POST for a draft post → 404", ...)                                   // Review Focus #4
it("POST with foreign Origin → 403", ...)
it("31st request in a window → 429", ...)
it("rate limit resets in the next window", ...)                           // vi.setSystemTime
expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
it("ReactionBar rolls back the optimistic count on 429", ...)            // jsdom, mocked fetch
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement. `active: true` → `insert … on conflict do nothing`. `active: false` → `delete`. The route runs its checks in this order: origin → rate limit → body (Zod) → `vid` → Post lookup.
- [ ] **Step 4:** Run `pnpm test src/lib src/features/reactions src/app/api/posts`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add post reactions with rate limiting`.

---

### Task 12: GitHub data

**Files:**

- Create: `src/features/github/{client,repo-stats,contributions}.ts`, `src/features/github/repo-stats.test.ts`, `src/features/github/contributions.test.ts`, `src/features/github/components/{repo-stats-badge,contribution-graph}.tsx`

**Interfaces:**

- Produces `getRepoStats(repo: string): Promise<RepoStats | null>`, with `RepoStats = { stars: number; language: string | null; pushedAt: Date; url: string }`. It calls REST `GET /repos/{repo}`.
- Produces `getContributionCalendar(username: string): Promise<ContributionCalendar | null>`, with `ContributionCalendar = { total: number; weeks: { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }[][] }`. It calls the GraphQL `user.contributionsCollection.contributionCalendar` for the last 12 months. The GraphQL API requires `GITHUB_TOKEN`; use a fine-grained token with no extra scopes.
- Both use `fetch(..., { next: { revalidate: 21600 } })` with `Authorization: Bearer ${GITHUB_TOKEN}` and a 5-second `AbortSignal.timeout`, and return `null` on any failure. They never throw.
- Level buckets: `0` when count = 0, otherwise quartiles of the year's non-zero counts.
- Produces `<RepoStatsBadge repo />` and `<ContributionGraph username />` (async server components that render nothing when the data is `null`).

- [ ] **Step 1: Write the failing tests** (with `fetch` mocked):

```ts
it("maps a repo response to RepoStats", ...)
it("returns null on 404, 403 rate limit, network error and timeout", ...)   // Review Focus #2
it("returns null when the GraphQL response has errors", ...)
it("buckets counts into levels 0-4 by quartile", ...)
it("ContributionGraph renders nothing when data is null", ...)
```

- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Implement as specified.
- [ ] **Step 4:** Run `pnpm test src/features/github`. Expected: PASS.
- [ ] **Step 5:** Commit: `feat: add cached github repo stats and contribution graph`.

---

### Task 13: Design system and site shell (Owner checkpoint)

**Files:**

- Create: `src/app/(site)/layout.tsx`, `src/components/site/{site-header,site-footer,theme-toggle,container}.tsx`, `src/components/site/theme-toggle.test.tsx`
- Modify: `src/app/globals.css` (design tokens as CSS variables, plus a Tailwind `@theme` mapping), `src/app/layout.tsx` (fonts via `next/font`, `ThemeProvider` from `next-themes` with `attribute="class"` and `defaultTheme="system"`)

**Interfaces:**

- Produces the tokens `--bg`, `--fg`, `--muted`, `--border`, `--accent` and `--accent-fg` for `.dark` and `:root`. Components use only these through Tailwind (`bg-bg`, `text-fg`…), never hard-coded colors.
- Produces `<Container>` (a narrow reading width matching the reference) and a header nav: About · Projects · Blog.

- [ ] **Step 1:** Inspect https://victoreke.com in a browser (DevTools: computed colors, font families, max-width, spacing scale). Propose tokens with a distinct accent color, not the reference's own. Then build the shell plus a throwaway `/design-preview` page showing type scale, colors, a project card and a post card in both themes.
- [ ] **Step 2: Owner checkpoint.** Stop and show the Owner `/design-preview` in dark and light mode. Don't continue to Task 14 until the Owner approves or adjusts the tokens.
- [ ] **Step 3: Write a test:** `ThemeToggle` switches the `class` between `dark` and `light`, and has an accessible label that reflects the next theme.
- [ ] **Step 4:** Run `pnpm test src/components/site`. Expected: PASS. Delete `/design-preview`.
- [ ] **Step 5:** Commit: `feat: add design tokens and site shell`.

---

### Task 14: Public pages

**Files:**

- Create: `src/app/(site)/page.tsx`, `src/app/(site)/about/page.tsx`, `src/app/(site)/projects/page.tsx`, `src/app/(site)/projects/[slug]/page.tsx`, `src/app/(site)/blog/page.tsx`, `src/app/(site)/blog/[slug]/page.tsx`, `src/app/(site)/not-found.tsx`, `src/components/site/{hero,social-links,experience-timeline,project-card,post-card,skill-group,video-embed}.tsx`, plus a `*.test.tsx` for `experience-timeline`, `project-card` and `video-embed`

**Interfaces:**

- Consumes: `getProfile`, `listSocialLinks`, `listExperiences`, `listSkillsByCategory`, `listPublishedProjects`, `getPublishedProject`, `listPublishedPosts`, `getPublishedPost`, `getReactionSummary`, `<ContributionGraph>`, `<RepoStatsBadge>`, `<ReactionBar>`, `<MediaImage>` and `<SimpleIcon>`.
- Detail pages call `notFound()` when the repository returns `null`. They use `generateStaticParams` with `dynamicParams = true` and rely on the admin actions' `revalidatePath` for freshness.
- Home before a Profile exists: render a minimal "Portfolio coming soon" message, not an error.

- [ ] **Step 1: Write the failing component tests:**

```ts
it("ExperienceTimeline shows 'Present' when endDate is null", ...)
it("ProjectCard links to /projects/<slug> and lists tech stack names", ...)
it("VideoEmbed renders an iframe with the embed url and a title", ...)
```

- [ ] **Step 2:** Run them. Expected: FAIL. Then implement the components and pages following the approved design. The section order follows the spec's Pages section.
- [ ] **Step 3:** Run `pnpm test src/components/site`. Expected: PASS. Then run `pnpm build`. Expected: the build succeeds with no type errors.
- [ ] **Step 4:** Commit: `feat: add public portfolio pages`.

---

### Task 15: SEO (metadata, sitemap, RSS, OG images)

**Files:**

- Create: `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/rss.xml/route.ts`, `src/app/(site)/blog/[slug]/opengraph-image.tsx`, `src/app/(site)/projects/[slug]/opengraph-image.tsx`, `src/lib/rss.ts`, `src/lib/rss.test.ts`, `src/app/sitemap.int.test.ts`
- Modify: each public page (`generateMetadata` with title, description and canonical URL from `SITE_URL`)

**Interfaces:**

- Produces `buildRss(posts: PostCard[], site: { url: string; title: string; description: string }): string` (RSS 2.0).
- `robots.ts` disallows `/admin` and `/api`.

- [ ] **Step 1: Write the failing tests:**

```ts
it("buildRss escapes titles and uses absolute links", ...) // title "A & B <c>" → "A &amp; B &lt;c&gt;"
it("sitemap includes published posts/projects and excludes drafts", ...)
```

- [ ] **Step 2:** Run them. Expected: FAIL. Implement, then run them again. Expected: PASS.
- [ ] **Step 3:** Commit: `feat: add sitemap, rss feed and social preview images`.

---

### Task 16: End-to-end flows

**Files:**

- Create: `playwright.config.ts`, `e2e/global-setup.ts`, `e2e/helpers/owner-session.ts`, `e2e/visitor-reacts.spec.ts`, `e2e/owner-publishes-post.spec.ts`, `e2e/admin-guard.spec.ts`
- Modify: `.github/workflows/ci.yml` (adds an `e2e` job: compose `db`, `pnpm build && pnpm start`, Playwright with Chromium, uploading traces when it fails)

**Interfaces:**

- `ownerSessionCookie(): Promise<{ name: string; value: string }>` mints an Auth.js JWT with `encode` from `@auth/core/jwt` using the test `AUTH_SECRET` and `githubId = OWNER_GITHUB_ID`. This is test-only code. **Don't add any test login provider to the app.**
- `global-setup.ts` runs migrations against the e2e database and seeds a Profile and one published Post. The app runs with `E2E=1`, so `getStorage()` (Task 5) returns memory storage.

- [ ] **Step 1: Write the specs:**
  - `visitor-reacts`: open the post, click 🔥 → the count shows 1, reload → it's still 1 and highlighted, click again → 0.
  - `owner-publishes-post`: with the owner cookie, create a draft → its public URL returns 404 → publish → the public URL shows the title and appears on `/blog`.
  - `admin-guard`: with no cookie, `/admin/posts` redirects to `/admin/sign-in`; with a cookie whose `githubId` isn't the Owner's, it also redirects.
- [ ] **Step 2:** Run `pnpm e2e`. Expected: all three pass. Fix any implementation bugs they reveal in the owning feature, not in the test.
- [ ] **Step 3:** Run `pnpm test:cov`. Expected: thresholds are met (≥80%).
- [ ] **Step 4:** Commit: `test: add end-to-end flows for reactions, publishing and admin guard`.

---

### Task 17: Vercel deployment, backups and runbook

**Files:**

- Create: `vercel.json` (`buildCommand: "node scripts/migrate.mjs && pnpm build"`), `.github/workflows/backup.yml`, `README.md`
- Modify: `.env.example` (every variable with a one-line description)

**Interfaces:**

- `backup.yml`: `schedule: cron "0 3 * * *"` plus `workflow_dispatch`. It runs `pg_dump -Fc "$NEON_DATABASE_URL"` using the `postgres:17` client, then `aws s3 cp` to `s3://$R2_BACKUP_BUCKET/db/<UTC-timestamp>.dump` with `--endpoint-url $R2_ENDPOINT`. Secrets: `NEON_DATABASE_URL`, `R2_ENDPOINT`, `R2_BACKUP_ACCESS_KEY_ID`, `R2_BACKUP_SECRET_ACCESS_KEY` and `R2_BACKUP_BUCKET`. Fourteen-day retention comes from an R2 lifecycle rule on that bucket.

- [ ] **Step 1:** Write `backup.yml`, then run it once with `workflow_dispatch` after the secrets are set. Expected: one `.dump` object in the backups bucket.
- [ ] **Step 2:** Write `README.md`, short and task-oriented:
  - **Local dev:** `docker compose up db`, `.env.local`, `pnpm db:migrate`, `pnpm dev`.
  - **Vercel setup:** import the repo; add Neon through the Vercel marketplace, turning on its branch-per-preview option so preview builds never migrate the production database; create the R2 buckets (prod, dev, backups) and set a 14-day lifecycle rule on backups; set CORS on the prod bucket to allow `PUT` from `SITE_URL`; create the GitHub OAuth app with callback `${SITE_URL}/api/auth/callback/github`; set the env variables.
  - **Moving to the private server:** `pg_dump` from Neon → `pg_restore` into the compose `db`, copy `.env`, set `SITE_DOMAIN`, run `docker compose --profile prod up -d`, update the OAuth callback URL and the R2 CORS origin, then switch DNS.
- [ ] **Step 3: Verify:** a push to `main` deploys on Vercel, `${SITE_URL}/api/health` returns `db: "ok"`, and signing in with the Owner's GitHub account reaches `/admin`.
- [ ] **Step 4:** Commit: `docs: add deployment runbook and nightly backup workflow`.
