import { sql } from "drizzle-orm";
import { check, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { media } from "./media";

export const profile = pgTable(
  "profile",
  {
    id: integer().primaryKey().default(1),
    name: text().notNull(),
    headline: text().notNull(),
    bio: text().notNull(),
    currentFocus: text().notNull(),
    contactEmail: text().notNull(),
    avatarMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    resumeMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [check("profile_singleton", sql`${table.id} = 1`)],
);

export const socialLinks = pgTable("social_links", {
  id: uuid().primaryKey().defaultRandom(),
  platform: text().notNull(),
  label: text().notNull(),
  url: text().notNull(),
  position: integer().notNull().default(0),
});
