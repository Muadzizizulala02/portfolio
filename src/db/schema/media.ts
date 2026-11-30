import { integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const mediaKind = pgEnum("media_kind", ["image", "file", "video"]);

export const media = pgTable("media", {
  id: uuid().primaryKey().defaultRandom(),
  kind: mediaKind().notNull(),
  key: text().notNull(),
  contentType: text().notNull(),
  bytes: integer().notNull(),
  width: integer(),
  height: integer(),
  variantWidths: integer().array().notNull().default([]),
  alt: text().notNull().default(""),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  finalizedAt: timestamp({ withTimezone: true }),
});
