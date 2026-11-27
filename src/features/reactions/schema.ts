import { z } from "zod";
import { EMOJI_KEYS, type Emoji } from "./emoji";

export type ReactionSummary = { counts: Record<Emoji, number>; mine: Emoji[] };

export const reactionBodySchema = z.strictObject({
  emoji: z.enum(EMOJI_KEYS as [Emoji, ...Emoji[]]),
  active: z.boolean(),
});

export type ReactionBody = z.infer<typeof reactionBodySchema>;

export const visitorIdSchema = z.uuidv4();
