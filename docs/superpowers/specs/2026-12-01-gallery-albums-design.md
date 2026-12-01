# Gallery albums and smaller tiles — Design Spec

Agreed in the design session of 2026-12-01. It changes the [Gallery design spec](2026-12-01-gallery-design.md); everything not mentioned here stays as written there.

## Smaller tiles

The public grid shows more columns on wider screens. It stays masonry with no cropping. The viewer and admin thumbnails do not change.

| Screen width | Columns |
| ------------ | ------- |
| under 640px  | 2       |
| from 640px   | 3       |
| from 1024px  | 4       |
| from 1280px  | 5       |
| from 1536px  | 6       |

## Album

- An Album has a name: 1 to 50 characters, unique ignoring letter case.
- A Gallery Item belongs to one Album or none.
- An Album has an address, `/gallery?album=<slug>`. The slug is made from the name when the Album is created and does not change on rename. A name with no usable letters or digits gets `album`; a taken slug gets a number (`japan-2026-2`). A new Album may reuse the slug of a deleted one.
- The Owner sets the order of Albums.

## Public page

- A row of filters above the grid: `All` first and selected by default, then Albums in the Owner's order.
- `All` shows every item, including those in no Album, ordered as before.
- Inside an Album, ordering, "Load more" and the viewer's previous and next cover only that Album.
- Albums with no items have no filter. If no Album has items, the filter row is hidden.
- An address naming a missing or empty Album shows `All`.
- An Album's page uses the Album name in its title.

## Loading

- Opening the Gallery shows a page skeleton: header, filters and a masonry of placeholder tiles.
- Each photo tile pulses, in the shape of its photo, until the photo has downloaded.
- "Load more" adds placeholder tiles under the grid while the next batch arrives.
- Switching Albums moves the highlight at once, keeps the filters, and replaces the photos with placeholder tiles until the Album arrives.

## Admin (`/admin/gallery`)

- Create, rename, reorder (up and down buttons, as for Skill Categories) and delete Albums.
- An `Album` dropdown for new items applies to the file picker, the drop area and the link field. It defaults to `No album`. A batch goes to the Album chosen when it started.
- The edit form of an item has the same dropdown.
- Checkboxes on the grid and a `Move to` action put several items in an Album, or in none, at once.
- Deleting an Album asks for confirmation and keeps its items, which then have no Album.
- Adding to an Album that no longer exists is refused with `That album no longer exists. Choose another.`

## Not included

Album descriptions, cover images or dates, items in several Albums, nested Albums, bulk delete, and Albums in the sitemap.

## Known limitations

- If the Owner moves or deletes items while a Visitor is browsing, "Load more" can skip an item until the page is reloaded.
- If an Album is deleted while files are uploading into it, the remaining files are refused, and files already uploaded for a refused item stay in storage unlisted.
