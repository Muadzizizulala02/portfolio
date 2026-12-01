# Gallery — Design Spec

Agreed in the design session of 2026-12-01. It adds to the [Portfolio design spec](2026-11-26-portfolio-design.md), which left a photos page out of v1. Terms follow [GLOSSARY.md](../../../GLOSSARY.md).

## Purpose

A public page where Visitors browse photos and videos the Owner chose to share. The Owner adds them in bulk with as little typing as possible. It is a showcase, not a backup: the Owner keeps their originals elsewhere. It is designed for a few hundred photos and a few dozen short videos.

## Gallery Item

One photo or one video on the Gallery.

- **Source**, exactly one of:
  - a photo: JPEG, PNG, WebP, AVIF or GIF, up to 15 MB
  - an uploaded video: MP4, up to 100 MB
  - a video link: YouTube, Vimeo or Loom
- **Caption**: optional, up to 300 characters. It is also the alt text. Without one, the alt text is `Photo from 1 Dec 2026` or `Video from 1 Dec 2026`.
- **Date**: defaults to the day the item is added, in the Owner's time zone. Editable. Photo metadata is not read.
- **Thumbnail** (videos only): for an uploaded MP4, a frame captured by the Owner's browser during upload. For a link, the provider's thumbnail. If either fails, the item is still added and shows a placeholder.

Items are public as soon as they are added. Photos are resized and their originals discarded, as for all other images.

## Public page (`/gallery`)

- Fourth item in the main navigation, and listed in the sitemap.
- Masonry layout: 2 columns on phones, 3 from the `sm` breakpoint (640px). Photos are never cropped. Uploaded videos take their thumbnail's shape. Linked videos, and videos without a thumbnail, are 16:9, and a link thumbnail is cropped to fill that shape.
- Newest date first; items with the same date are newest added first. Each item goes into the shortest column (leftmost on a tie), so the order reads left to right, then down.
- 24 items at first, then a "Load more" button.
- Video tiles show a play icon. Nothing autoplays.
- Selecting an item opens a full-screen viewer with the photo or video player, caption, date, previous and next controls (also arrow keys and swipe), and Escape to close. Previous and next move through the loaded items and stop at either end.
- With no items, the page says `Nothing in the gallery yet.`

## Admin (`/admin/gallery`)

- A file picker and drop area that accept several photos and videos at once. Files upload one at a time. A failed file is reported by name and the rest continue.
- A field for adding a video link.
- A thumbnail grid to edit each item's caption and date, or delete it after confirmation.
- Deleting removes the item and its stored files. If the files cannot be removed, the item stays and the Owner can retry.

## Not included

Tags, drafts, bulk delete, bulk editing beyond moving items between Albums, Reactions, a download button, a home page preview, per-item pages or share links, `.heic` or `.mov` files, and reading photo metadata.

Albums and a denser grid were added later: see [the Albums design](2026-12-01-gallery-albums-design.md).

## Known limitations

- An uploaded MP4 is published byte for byte, including any metadata it carries, such as the recording location. Photos have their metadata stripped.
- An animated GIF is published as a still image (existing image processing).
- If saving an item fails after its files were uploaded, those files stay in storage unlisted.
- If items are deleted while a Visitor is browsing, "Load more" can skip an item until the page is reloaded.
