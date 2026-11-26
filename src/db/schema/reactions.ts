import { pgEnum, pgTable, primaryKey, timestamp, uuid } from "drizzle-orm/pg-core";
import { posts } from "./posts";

export const reactionEmoji = pgEnum("reaction_emoji", [
  "thumbsup",
  "heart",
  "fire",
  "tada",
  "thinking",
]);

export const reactions = pgTable(
  "reactions",
  {
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    visitorId: uuid().notNull(),
    emoji: reactionEmoji().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.postId, table.visitorId, table.emoji] })],
);
