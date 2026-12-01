# Portfolio — Design Spec

Agreed in the design session of 2026-11-26. Terms follow [GLOSSARY.md](../../../GLOSSARY.md); decisions with lasting trade-offs are in [docs/adr/](../../adr/).

## Purpose

A personal Portfolio where the Owner presents Projects, Skills, Experience and Posts. Visitors read the content and react to Posts. Visual reference: https://victoreke.com. We copy its layout and feel, not its content or branding.

## Content (Owner-managed via `/admin`)

- **Profile** (exactly one): name, headline, bio, avatar, current focus, contact email, résumé PDF, and an ordered list of social links (platform icon + URL).
- **Skill Category**: Owner-defined name, manually ordered.
- **Skill**: name, one Skill Category, icon (a Simple Icons slug, or an uploaded image as fallback), optional link, optional one-line note, manually ordered. No proficiency levels.
- **Experience**: company, optional company URL, logo, role, start date, optional end date (missing = present), description.
- **Project**: title, slug, tagline, thumbnail, optional GitHub repo, optional live URL, optional demo video (YouTube, Vimeo or Loom embed link only, never an uploaded file), tech stack chosen from existing Skills, optional Markdown write-up, optional screenshot gallery, Draft/Published, featured flag, manual order.
- **Post**: title, slug, excerpt, cover image, Markdown body (live preview, syntax-highlighted code), Draft/Published. The publish date is set on first publish and can be edited afterwards. Estimated read time is shown. No scheduled publishing.

Content changes go live without a rebuild.

## Pages

- **Home**: hero (Profile), social links, GitHub contribution graph, Experience timeline, featured Projects.
- **About**: bio, current focus, Skills grouped by Skill Category, résumé download.
- **Projects**: list of published Projects, plus a detail page per Project. Detail pages show repo stats when a GitHub repo is set.
- **Blog**: list of published Posts, plus a detail page per Post with Reactions.
- Not in v1: Heroes list, soft-skills block, external publication links, comments, contact form, analytics, view counts.
- **Gallery**: added later, see [the Gallery design](2026-12-01-gallery-design.md).
- Light/dark toggle that defaults to the Visitor's system setting. Dark is designed first.
- Sitemap, RSS feed for Posts, and generated social preview images for Posts and Projects.

## Visitors and Reactions

- Visitors are anonymous and never sign in.
- A fixed set of five emoji: 👍 ❤️ 🔥 🎉 🤔. A Visitor holds at most one of each emoji per Post and can withdraw it. Visitors are identified by a cookie.
- Reactions are rate-limited per IP, with counters stored in Postgres.
- Deleting a Post deletes its Reactions. Unpublishing a Post keeps them.

## Owner authentication

GitHub OAuth (Auth.js), allowed for exactly one GitHub user ID. Any other account is rejected.

## GitHub data

Project repo stats (stars, primary language, last push) and the Owner's contribution calendar, cached on the server for hours. If GitHub fails, pages still render without this data.

## Hosting (ADR 0002)

- **Phase 1: Vercel.** Neon Postgres via the standard Postgres driver. Cloudflare R2 via the S3 API, with separate dev and prod buckets. Production deploys from `main`, preview URLs come from pull requests. A nightly GitHub Action runs `pg_dump` into a private R2 backups bucket and keeps 14 days.
- **Phase 2: Owner's private server.** The same image runs with Docker Compose: app, Postgres 17, Caddy (automatic HTTPS) and a nightly `pg_dump` backup container keeping 14 days. Storage stays on R2, or moves to a self-hosted S3-compatible store; that's decided at migration time.
- No Vercel-specific services: no Blob, KV, Edge Config or Image Optimization. Images are resized when uploaded with `sharp` and served from R2. Uploads go straight from the browser to storage using presigned URLs.
- CI builds the Docker image on every push and pushes it to GHCR from `main`.

## Quality

Test-first. At least 80% coverage. Vitest for unit and integration tests, Playwright for the main user flows.

## Decided during implementation

Exact palette, fonts and accent color. These are taken from the reference site, and the Owner approves a mockup before the public pages are built.
