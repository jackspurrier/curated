"use client";

import { useState, useTransition } from "react";
import { voteInvite } from "@/app/actions";

/** Back a proposed curator. */
export function VoteButton({ id, count, voted }: { id: string; count: number; voted: boolean }) {
  const [state, setState] = useState({ voted, count });
  const [, start] = useTransition();
  return (
    <button
      onClick={() =>
        start(async () => {
          const was = state.voted;
          setState({ voted: !was, count: state.count + (was ? -1 : 1) });
          if (!was) navigator.vibrate?.(6);
          await voteInvite(id, was);
        })
      }
      aria-pressed={state.voted}
      aria-label={state.voted ? `You back this. ${state.count} votes. Tap to undo.` : `Back this. ${state.count} votes.`}
      className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border text-sm transition active:scale-95 ${
        state.voted ? "border-paper bg-paper text-ink" : "border-line"
      }`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
        <path d="M12 5l7 9H5z" fill="currentColor" />
      </svg>
      <span className="tabular-nums leading-none">{state.count}</span>
    </button>
  );
}
