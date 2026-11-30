import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { media } from "./media";

export const certificates = pgTable("certificates", {
  id: uuid().primaryKey().defaultRandom(),
  title: text().notNull(),
  mediaId: uuid()
    .notNull()
    .references(() => media.id, { onDelete: "restrict" }),
  iconSlug: text(),
  iconMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
