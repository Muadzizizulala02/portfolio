# Built-in admin dashboard instead of a headless CMS

The Owner edits all content through an admin dashboard built into the Next.js app, backed by the app's own Postgres database, rather than through a headless CMS such as Sanity (which the design reference uses), Payload or Strapi. Hosted Sanity would put the content outside infrastructure the Owner controls. A self-hosted CMS would add a second service to run and upgrade, just to serve a single editor. Reactions already need an application database, so keeping content in the same database means one data store to migrate and back up.

## Consequences

- The admin interface (forms, Markdown editor, uploads, ordering) is code we write and maintain ourselves, not something a CMS provides.
- Changing content never requires a rebuild or redeploy.
