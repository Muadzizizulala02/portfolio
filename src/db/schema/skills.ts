import { integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { media } from "./media";

export const skillCategories = pgTable("skill_categories", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull().unique(),
  position: integer().notNull().default(0),
});

export const skills = pgTable("skills", {
  id: uuid().primaryKey().defaultRandom(),
  categoryId: uuid()
    .notNull()
    .references(() => skillCategories.id, { onDelete: "restrict" }),
  name: text().notNull(),
  iconSlug: text(),
  iconMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  url: text(),
  note: text(),
  position: integer().notNull().default(0),
});
