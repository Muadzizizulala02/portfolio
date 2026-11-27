"use client";

import { useState } from "react";
import { ReactionButton } from "@/features/reactions/components/reaction-bar";
import { EMOJI_KEYS, type Emoji } from "@/features/reactions/emoji";

const COUNTS: Record<Emoji, number> = { thumbsup: 12, heart: 7, fire: 3, tada: 1, thinking: 0 };

export function ReactionSample() {
  const [mine, setMine] = useState<readonly Emoji[]>(["heart"]);
  const toggle = (emoji: Emoji) =>
    setMine((current) =>
      current.includes(emoji) ? current.filter((e) => e !== emoji) : [...current, emoji],
    );

  return (
    <div role="group" aria-label="Reactions" className="flex flex-wrap gap-2">
      {EMOJI_KEYS.map((emoji) => {
        const pressed = mine.includes(emoji);
        return (
          <ReactionButton
            key={emoji}
            emoji={emoji}
            count={COUNTS[emoji] + (pressed ? 1 : 0)}
            pressed={pressed}
            busy={emoji === "tada"}
            onToggle={toggle}
          />
        );
      })}
    </div>
  );
}
