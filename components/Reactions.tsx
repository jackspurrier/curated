"use client";

import { useEffect, useState, useTransition } from "react";
import type { Reaction } from "@/lib/types";
import { EMOJIS } from "@/lib/emoji";
import { toggleReaction } from "@/app/actions";

/** Slack-style emoji reactions: tap a chip to add or remove yours, or pick a new one. */
export function Reactions({ logId, reactions, meId, size = "md" }: { logId: string; reactions: Reaction[]; meId: string; size?: "md" | "lg" }) {
  const [list, setList] = useState<Required<Reaction>[]>(() => reactions.map((r) => ({ user_id: r.user_id, emoji: r.emoji ?? "❤️" })));
  const [picking, setPicking] = useState(false);
  const [popped, setPopped] = useState<string | null>(null);
  const [, start] = useTransition();

  useEffect(() => setList(reactions.map((r) => ({ user_id: r.user_id, emoji: r.emoji ?? "❤️" }))), [reactions]);

  const counts = EMOJIS.map((e) => ({ e, n: list.filter((r) => r.emoji === e).length, mine: list.some((r) => r.emoji === e && r.user_id === meId) })).filter(
    (x) => x.n > 0
  );

  function toggle(emoji: string) {
    const mine = list.some((r) => r.emoji === emoji && r.user_id === meId);
    setList((l) => (mine ? l.filter((r) => !(r.emoji === emoji && r.user_id === meId)) : [...l, { user_id: meId, emoji }]));
    setPicking(false);
    if (!mine) {
      setPopped(emoji);
      navigator.vibrate?.(8);
      setTimeout(() => setPopped(null), 350);
    }
    start(() => toggleReaction(logId, emoji, mine));
  }

  const chip = size === "lg" ? "h-10 px-3 text-base" : "h-8 px-2.5 text-sm";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {counts.map(({ e, n, mine }) => (
        <button
          key={e}
          onClick={() => toggle(e)}
          aria-pressed={mine}
          aria-label={`${e} ${n}${mine ? ", including you" : ""}`}
          className={`inline-flex items-center gap-1 rounded-full border transition active:scale-95 ${chip} ${
            mine ? "border-gold/70 bg-gold/15 text-paper" : "border-line bg-ink/40 text-paper/85"
          }`}
        >
          <span className={popped === e ? "animate-pop" : ""}>{e}</span>
          <span className="tabular-nums">{n}</span>
        </button>
      ))}
      {picking ? (
        <div className="inline-flex animate-fade items-center gap-0.5 rounded-full border border-line bg-panel px-1" role="group" aria-label="Pick a reaction">
          {EMOJIS.map((e) => (
            <button key={e} onClick={() => toggle(e)} className="flex h-9 w-9 items-center justify-center rounded-full text-lg transition active:scale-90" aria-label={`React ${e}`}>
              {e}
            </button>
          ))}
          <button onClick={() => setPicking(false)} className="h-9 w-7 text-sm text-mute" aria-label="Close">
            ✕
          </button>
        </div>
      ) : (
        <button
          onClick={() => setPicking(true)}
          aria-label="Add a reaction"
          className={`inline-flex items-center gap-1 rounded-full border border-dashed border-line text-mute transition active:scale-95 ${chip}`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
            <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8M9 9.8v.4M15 9.8v.4" />
            </g>
          </svg>
          {counts.length === 0 && <span>React</span>}
        </button>
      )}
    </div>
  );
}
