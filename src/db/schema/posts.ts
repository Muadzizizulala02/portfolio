import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { publishStatus } from "./enums";
import { media } from "./media";

export const posts = pgTable("posts", {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  excerpt: text().notNull(),
  coverMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  body: text().notNull(),
  status: publishStatus().notNull().default("draft"),
  publishedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});
