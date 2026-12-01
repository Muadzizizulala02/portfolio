import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { media } from "./media";

export const albums = pgTable(
  "albums",
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    slug: text().notNull().unique(),
    position: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("albums_name_lower_unique").on(sql`lower(${table.name})`)],
);

export const galleryItems = pgTable(
  "gallery_items",
  {
    id: uuid().primaryKey().defaultRandom(),
    mediaId: uuid()
      .unique()
      .references(() => media.id, { onDelete: "restrict" }),
    thumbnailMediaId: uuid()
      .unique()
      .references(() => media.id, { onDelete: "set null" }),
    videoUrl: text(),
    thumbnailUrl: text(),
    albumId: uuid().references(() => albums.id, { onDelete: "set null" }),
    caption: text().notNull().default(""),
    date: date({ mode: "string" }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("gallery_items_one_source", sql`num_nonnulls(${table.mediaId}, ${table.videoUrl}) = 1`),
    index("gallery_items_album_id_index").on(table.albumId),
  ],
);
