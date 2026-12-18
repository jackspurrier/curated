"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import type { FeedLog } from "@/lib/types";
import { toggleLike } from "@/app/actions";
import { Cover } from "./Cover";
import { Stars } from "./Stars";
import { Avatar } from "./Avatar";

export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function LogCard({ log, meId, showUser = true }: { log: FeedLog; meId: string; showUser?: boolean }) {
  const liked = log.log_likes.some((l) => l.user_id === meId);
  const [state, setState] = useOptimistic({ liked, count: log.log_likes.length });
  const [, start] = useTransition();
  const mine = log.user_id === meId;

  return (
    <article className="flex gap-4 border-b border-line/60 px-5 py-5">
      <Link href={`/album/${log.album_id}`} className="w-[84px] shrink-0">
        <Cover album={log.albums} className="shadow-lg" />
      </Link>
      <div className="min-w-0 flex-1">
        {showUser && (
          <Link href={`/u/${log.profiles.username}`} className="mb-1.5 flex items-center gap-2 text-sm">
            <Avatar name={log.profiles.display_name} hue={log.profiles.hue} size={20} />
            <span className="font-semibold">{log.profiles.display_name}</span>
            <span className="text-mute">· {timeAgo(log.created_at)}</span>
          </Link>
        )}
        <Link href={`/album/${log.album_id}`} className="block">
          <p className="truncate font-display text-[22px] leading-tight">{log.albums.title}</p>
          <p className="truncate text-sm text-mute">
            {log.albums.artist}
            {log.albums.kind === "EP" && <span className="ml-1.5 rounded bg-line px-1 py-px text-[10px] font-semibold text-paper/80">EP</span>}
          </p>
        </Link>
        <div className="mt-1.5 flex items-center gap-2">
          <Stars value={log.rating != null ? Number(log.rating) : null} />
          {log.loved && (
            <svg width="14" height="14" viewBox="0 0 24 24" aria-label="Loved">
              <path d="M12 20.5s-7.5-4.6-9.2-9.3C1.6 7.8 3.9 4.5 7.3 4.5c2 0 3.5 1.1 4.7 2.7 1.2-1.6 2.7-2.7 4.7-2.7 3.4 0 5.7 3.3 4.5 6.7-1.7 4.7-9.2 9.3-9.2 9.3z" fill="#ff5c4d" />
            </svg>
          )}
          {log.relisten && <span className="text-xs text-mute">↻</span>}
          {!showUser && <span className="text-xs text-mute">{new Date(log.listened_on + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>}
        </div>
        {log.review && <p className="mt-2 line-clamp-4 whitespace-pre-line text-[15px] leading-snug text-paper/90">{log.review}</p>}
        {!mine && (
          <button
            onClick={() =>
              start(async () => {
                setState({ liked: !state.liked, count: state.count + (state.liked ? -1 : 1) });
                await toggleLike(log.id, state.liked);
              })
            }
            aria-pressed={state.liked}
            className={`mt-2 -ml-1 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm ${state.liked ? "text-coral" : "text-mute"}`}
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
        )}
        {mine && state.count > 0 && <p className="mt-2 text-sm text-mute">♥ {state.count}</p>}
      </div>
    </article>
  );
}
