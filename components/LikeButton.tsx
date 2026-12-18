"use client";

import { useOptimistic, useTransition } from "react";
import { toggleLike } from "@/app/actions";

export function LikeButton({ logId, likes, meId, mine }: { logId: string; likes: { user_id: string }[]; meId: string; mine: boolean }) {
  const liked = likes.some((l) => l.user_id === meId);
  const [state, setState] = useOptimistic({ liked, count: likes.length });
  const [, start] = useTransition();

  if (mine) return state.count > 0 ? <p className="inline-flex h-9 items-center px-1 text-sm text-mute">♥ {state.count}</p> : null;

  return (
    <button
      onClick={() =>
        start(async () => {
          setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
          await toggleLike(logId, state.liked);
        })
      }
      aria-pressed={state.liked}
      className={`-ml-1 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm ${state.liked ? "text-coral" : "text-mute"}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.9 4.5 7.3 4.5c2 0 3.5 1.1 4.7 2.7 1.2-1.6 2.7-2.7 4.7-2.7 3.4 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3z"
          fill={state.liked ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
      {state.count > 0 ? state.count : "Like"}
    </button>
  );
}
