"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Reaction } from "@/lib/types";
import { EMOJIS, labelFor } from "@/lib/emoji";
import { toggleReaction, toggleCommentReaction } from "@/app/actions";

type R = { user_id: string; emoji: string; name: string };

const toList = (rs: Reaction[], meId: string): R[] =>
  rs.map((r) => ({ user_id: r.user_id, emoji: r.emoji ?? "🔥", name: r.user_id === meId ? "You" : r.profiles?.display_name ?? "A curator" }));

/**
 * Emoji reactions. Tap a reaction to see who left it (and add or remove yours);
 * tap the smiley to add a new one.
 */
export function Reactions({
  logId,
  commentId,
  reactions,
  meId,
  size = "md",
}: {
  logId?: string;
  commentId?: string;
  reactions: Reaction[];
  meId: string;
  size?: "sm" | "md" | "lg";
}) {
  const [list, setList] = useState<R[]>(() => toList(reactions, meId));
  const [picking, setPicking] = useState(false);
  const [showing, setShowing] = useState<string | null>(null);
  const [popped, setPopped] = useState<string | null>(null);
  const [, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setList(toList(reactions, meId)), [reactions, meId]);

  useEffect(() => {
    if (!showing && !picking) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setShowing(null);
        setPicking(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [showing, picking]);

  const groups = EMOJIS.map((e) => {
    const who = list.filter((r) => r.emoji === e);
    return { e, who, mine: who.some((r) => r.user_id === meId) };
  }).filter((g) => g.who.length > 0);

  function toggle(emoji: string) {
    const mine = list.some((r) => r.emoji === emoji && r.user_id === meId);
    setList((l) => (mine ? l.filter((r) => !(r.emoji === emoji && r.user_id === meId)) : [...l, { user_id: meId, emoji, name: "You" }]));
    setPicking(false);
    if (!mine) {
      setPopped(emoji);
      navigator.vibrate?.(8);
      setTimeout(() => setPopped(null), 350);
    }
    start(() => (commentId ? toggleCommentReaction(commentId, emoji, mine) : toggleReaction(logId!, emoji, mine)));
  }

  const chip = size === "lg" ? "h-10 px-3 text-base" : size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-sm";
  const open = groups.find((g) => g.e === showing);

  return (
    <div ref={box} className="relative">
      <div className="flex flex-wrap items-center gap-1.5">
        {groups.map(({ e, who, mine }) => (
          <button
            key={e}
            onClick={() => {
              setPicking(false);
              setShowing(showing === e ? null : e);
            }}
            aria-expanded={showing === e}
            aria-label={`${labelFor(e)} from ${who.map((w) => w.name).join(", ")}`}
            className={`inline-flex items-center gap-1 rounded-full border transition active:scale-95 ${chip} ${
              mine ? "border-paper bg-paper/[.06] text-paper" : "border-line bg-panel text-paper/85"
            }`}
          >
            <span className={popped === e ? "animate-pop" : ""}>{e}</span>
            <span className="tabular-nums">{who.length}</span>
          </button>
        ))}
        {picking ? (
          <div className="inline-flex animate-fade items-center gap-0.5 rounded-2xl border border-line bg-panel px-1 py-0.5" role="group" aria-label="Pick a reaction">
            {EMOJIS.map((e) => (
              <button
                key={e}
                onClick={() => toggle(e)}
                className="flex w-[46px] flex-col items-center justify-center rounded-xl py-1 transition active:scale-90"
                aria-label={`React ${labelFor(e)}`}
              >
                <span className="text-lg leading-none">{e}</span>
                <span className="mt-0.5 text-[9px] leading-none text-mute">{labelFor(e)}</span>
              </button>
            ))}
            <button onClick={() => setPicking(false)} className="h-9 w-7 text-sm text-mute" aria-label="Close">
              ✕
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              setShowing(null);
              setPicking(true);
            }}
            aria-label="Add a reaction"
            className={`inline-flex items-center gap-1 rounded-full border border-dashed border-line text-mute transition active:scale-95 ${chip}`}
          >
            <svg width={size === "sm" ? 13 : 16} height={size === "sm" ? 13 : 16} viewBox="0 0 24 24" aria-hidden>
              <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M8.5 14.5c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8M9 9.8v.4M15 9.8v.4" />
              </g>
            </svg>
            {groups.length === 0 && size !== "sm" && <span>react</span>}
          </button>
        )}
      </div>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-2 w-64 animate-fade rounded-xl border border-line bg-panel p-3 shadow-[0_12px_32px_-12px_rgba(0,0,0,.25)]">
          <p className="text-sm text-mute">
            <span className="mr-1 text-base">{open.e}</span>
            <span className="text-paper">{labelFor(open.e)}</span> · from
          </p>
          <ul className="mt-1.5 space-y-1">
            {open.who.map((w) => (
              <li key={w.user_id} className="text-[15px]">
                {w.name}
              </li>
            ))}
          </ul>
          <button
            onClick={() => {
              toggle(open.e);
              setShowing(null);
            }}
            className="mt-3 h-9 w-full rounded-full border border-line text-sm"
          >
            {open.mine ? `Remove my ${open.e}` : `Add my ${open.e} ${labelFor(open.e)}`}
          </button>
        </div>
      )}
    </div>
  );
}
