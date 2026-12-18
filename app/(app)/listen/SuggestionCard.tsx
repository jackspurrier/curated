"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { Album } from "@/lib/types";
import { respondSuggestion } from "@/app/actions";
import { Cover } from "@/components/Cover";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";

export type SuggestionRow = {
  id: string;
  note: string;
  created_at: string;
  album_id: string;
  albums: Album;
  profiles: { display_name: string; hue: number; username: string };
};

/** A friend's suggestion, with why — save it to your list or skip it. */
export function SuggestionCard({ s }: { s: SuggestionRow }) {
  const [state, setState] = useState<"new" | "saved" | "dismissed">("new");
  const [, start] = useTransition();
  if (state === "dismissed") return null;

  const act = (status: "saved" | "dismissed") =>
    start(async () => {
      setState(status);
      await respondSuggestion(s.id, s.album_id, status);
    });

  return (
    <article className="mx-4 mb-3 rounded-2xl bg-panel p-4">
      <p className="flex items-center gap-2 text-sm text-mute">
        <Avatar name={s.profiles.display_name} hue={s.profiles.hue} size={22} />
        <span>
          <Link href={`/u/${s.profiles.username}`} className="font-medium text-paper">
            {s.profiles.display_name}
          </Link>{" "}
          suggested this · {timeAgo(s.created_at)}
        </span>
      </p>
      <Link href={`/album/${s.album_id}`} className="mt-3 flex items-center gap-3">
        <Cover album={s.albums} className="w-16 shrink-0" thumb />
        <span className="min-w-0">
          <span className="block truncate font-display text-[19px] leading-tight">{s.albums.title}</span>
          <span className="block truncate text-sm text-mute">
            {s.albums.artist}
            {s.albums.year ? ` · ${s.albums.year}` : ""}
          </span>
        </span>
      </Link>
      {s.note && <p className="mt-3 rounded-xl rounded-tl-sm bg-ink px-3.5 py-2.5 text-[15px] leading-snug">&ldquo;{s.note}&rdquo;</p>}
      {state === "saved" ? (
        <p className="mt-3 text-sm text-mute">Saved to your list below.</p>
      ) : (
        <div className="mt-3 flex gap-2">
          <button onClick={() => act("saved")} className="h-10 flex-1 rounded-full bg-paper text-sm font-medium text-ink">
            Save for later
          </button>
          <button onClick={() => act("dismissed")} className="h-10 rounded-full border border-line px-4 text-sm text-mute">
            Not for me
          </button>
        </div>
      )}
    </article>
  );
}
