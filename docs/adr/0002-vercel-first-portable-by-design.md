# Vercel first, portable to self-hosting by design

The Portfolio runs on Vercel first and will later move to the Owner's private server, with only one host live at a time. To keep that move a data copy plus env-variable changes, the app depends only on standard protocols: Postgres through the standard wire driver (Neon on Vercel, the compose Postgres later) and object storage through the S3 API (Cloudflare R2). Vercel-specific services such as Blob, KV, Edge Config and Image Optimization are deliberately not used, even where they would be simpler, because each would need a rewrite when moving to self-hosting.

## Consequences

- Images are resized when uploaded and served from R2, not through `next/image` optimization.
- Rate limiting lives in Postgres because in-memory limits don't work across serverless instances.
- The Docker image is built in CI from day one, so self-hosting never stops working without anyone noticing.
