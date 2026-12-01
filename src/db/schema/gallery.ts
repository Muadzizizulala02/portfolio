import { sql } from "drizzle-orm";
import { check, date, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { media } from "./media";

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
    caption: text().notNull().default(""),
    date: date({ mode: "string" }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("gallery_items_one_source", sql`num_nonnulls(${table.mediaId}, ${table.videoUrl}) = 1`),
  ],
);
