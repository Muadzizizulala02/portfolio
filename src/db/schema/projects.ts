import { boolean, integer, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { publishStatus } from "./enums";
import { media } from "./media";
import { skills } from "./skills";

export const projects = pgTable("projects", {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  tagline: text().notNull(),
  thumbnailMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  githubRepo: text(),
  liveUrl: text(),
  demoVideoUrl: text(),
  demoVideoMediaId: uuid().references(() => media.id, { onDelete: "set null" }),
  body: text(),
  status: publishStatus().notNull().default("draft"),
  featured: boolean().notNull().default(false),
  position: integer().notNull().default(0),
  publishedAt: timestamp({ withTimezone: true }),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const projectSkills = pgTable(
  "project_skills",
  {
    projectId: uuid()
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    skillId: uuid()
      .notNull()
      .references(() => skills.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.skillId] })],
);

export const projectScreenshots = pgTable("project_screenshots", {
  id: uuid().primaryKey().defaultRandom(),
  projectId: uuid()
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  mediaId: uuid()
    .notNull()
    .references(() => media.id, { onDelete: "restrict" }),
  caption: text().notNull().default(""),
  position: integer().notNull().default(0),
});
