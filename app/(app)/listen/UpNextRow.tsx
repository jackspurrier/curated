"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album } from "@/lib/types";
import { toggleListen } from "@/app/actions";
import { Cover } from "@/components/Cover";
import { LogSheet } from "@/components/LogSheet";
import { spotifySearchUrl } from "@/lib/links";

export function UpNextRow({ album }: { album: Album }) {
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const [gone, setGone] = useState(false);
  const router = useRouter();
  if (gone) return null;

  return (
    <div className="flex items-center gap-4 px-5 py-3">
      <Link href={`/album/${album.id}`} className="w-16 shrink-0">
        <Cover album={album} thumb />
      </Link>
      <Link href={`/album/${album.id}`} className="min-w-0 flex-1">
        <p className="truncate font-semibold">{album.title}</p>
        <p className="truncate text-sm text-mute">
          {album.artist} · {album.kind}
        </p>
      </Link>
      <a
        href={album.spotify_url || spotifySearchUrl(album)}
        target="_blank"
        rel="noreferrer"
        aria-label={`Play ${album.title} on Spotify`}
        className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1ed760] text-ink"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
        </svg>
      </a>
      <button onClick={() => setOpen(true)} className="h-10 rounded-full bg-gold px-4 text-sm font-semibold text-ink">
        Rate
      </button>
      <button
        aria-label={`Remove ${album.title}`}
        onClick={() =>
          start(async () => {
            setGone(true);
            await toggleListen(album.id, true);
            router.refresh();
          })
        }
        className="flex h-10 w-8 items-center justify-center text-mute"
      >
        ✕
      </button>
      {open && <LogSheet album={album} onClose={() => setOpen(false)} onSaved={() => setGone(true)} />}
    </div>
  );
}
