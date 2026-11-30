"use client";

import { useEffect, useRef, useState } from "react";
import { EMOJI, EMOJI_KEYS, EMOJI_LABEL, type Emoji } from "../emoji";
import type { ReactionSummary } from "../schema";
import { applyReaction, isReactionSummary, mergeEmoji } from "../summary";

const RATE_LIMITED_MESSAGE = "You're reacting too fast — try again in a moment";
const FAILED_MESSAGE = "Your reaction could not be saved — try again";

type Outcome = { summary: ReactionSummary } | { message: string };

async function readSummary(response: Response): Promise<ReactionSummary | null> {
  try {
    const body: unknown = await response.json();
    const data = (body as { data?: unknown } | null)?.data;
    return isReactionSummary(data) ? data : null;
  } catch {
    return null;
  }
}

async function sendReaction(url: string, emoji: Emoji, active: boolean): Promise<Outcome> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emoji, active }),
    });
    if (response.status === 429) return { message: RATE_LIMITED_MESSAGE };
    const summary = response.ok ? await readSummary(response) : null;
    return summary ? { summary } : { message: FAILED_MESSAGE };
  } catch {
    return { message: FAILED_MESSAGE };
  }
}

type ReactionButtonProps = {
  emoji: Emoji;
  count: number;
  pressed: boolean;
  busy: boolean;
  onToggle: (emoji: Emoji) => void;
};

function ReactionButton({ emoji, count, pressed, busy, onToggle }: ReactionButtonProps) {
  const label = `React with ${EMOJI_LABEL[emoji]}, ${count} ${count === 1 ? "reaction" : "reactions"}`;
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      aria-disabled={busy}
      onClick={() => onToggle(emoji)}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-sm text-muted transition-colors hover:border-muted hover:text-fg aria-disabled:opacity-60 aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:font-semibold aria-pressed:text-fg"
    >
      <span aria-hidden="true">{EMOJI[emoji]}</span>
      <span aria-hidden="true" className="tabular-nums">
        {count}
      </span>
    </button>
  );
}

export function ReactionBar({ slug, initial }: { slug: string; initial: ReactionSummary }) {
  const url = `/api/posts/${encodeURIComponent(slug)}/reactions`;
  const [summary, setSummary] = useState(initial);
  const [busy, setBusy] = useState<readonly Emoji[]>([]);
  const [message, setMessage] = useState("");
  const latest = useRef(initial);
  const inFlight = useRef(new Set<Emoji>());
  const toggled = useRef(new Set<Emoji>());

  const commit = (update: (current: ReactionSummary) => ReactionSummary) => {
    latest.current = update(latest.current);
    setSummary(latest.current);
  };

  const markBusy = (emoji: Emoji, isBusy: boolean) => {
    if (isBusy) inFlight.current.add(emoji);
    else inFlight.current.delete(emoji);
    setBusy([...inFlight.current]);
  };

  useEffect(() => {
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal })
      .then(async (response) => (response.ok ? readSummary(response) : null))
      .then((fresh) => {
        if (!fresh) return;
        const untouched = EMOJI_KEYS.filter((emoji) => !toggled.current.has(emoji));
        commit((current) =>
          untouched.reduce((next, emoji) => mergeEmoji(next, fresh, emoji), current),
        );
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [url]);

  const toggle = async (emoji: Emoji) => {
    if (inFlight.current.has(emoji)) return;
    const active = !latest.current.mine.includes(emoji);
    toggled.current.add(emoji);
    markBusy(emoji, true);
    setMessage("");
    commit((current) => applyReaction(current, emoji, active));

    const outcome = await sendReaction(url, emoji, active);
    if ("summary" in outcome) {
      commit((current) => mergeEmoji(current, outcome.summary, emoji));
    } else {
      commit((current) => applyReaction(current, emoji, !active));
      setMessage(outcome.message);
    }
    markBusy(emoji, false);
  };

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Reactions" className="flex flex-wrap justify-center gap-2">
        {EMOJI_KEYS.map((emoji) => (
          <ReactionButton
            key={emoji}
            emoji={emoji}
            count={summary.counts[emoji]}
            pressed={summary.mine.includes(emoji)}
            busy={busy.includes(emoji)}
            onToggle={toggle}
          />
        ))}
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm">
        {message}
      </p>
    </div>
  );
}
