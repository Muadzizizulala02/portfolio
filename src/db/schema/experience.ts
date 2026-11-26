import { date, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { media } from "./media";

export const experiences = pgTable("experiences", {
  id: uuid().primaryKey().defaultRandom(),
  company: text().notNull(),
  companyUrl: text(),
  logoMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  role: text().notNull(),
  startDate: date({ mode: "string" }).notNull(),
  endDate: date({ mode: "string" }),
  description: text().notNull(),
});
