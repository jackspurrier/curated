"use client";

import { Portal } from "@/components/Portal";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album } from "@/lib/types";
import { toggleListen } from "@/app/actions";
import { Cover } from "@/components/Cover";
import { LogSheet } from "@/components/LogSheet";
import { spotifySearchUrl } from "@/lib/links";

type Crate = "listen" | "vinyl" | "live";

/** Where to act on a saved record: play it, find a copy, or find dates. */
function action(album: Album, kind: Crate) {
  const q = encodeURIComponent(`${album.artist} ${album.title}`);
  if (kind === "vinyl") return { href: `https://www.discogs.com/search/?q=${q}&type=release&format=Vinyl`, label: "find a copy" };
  if (kind === "live") return { href: `https://www.songkick.com/search?query=${encodeURIComponent(album.artist)}`, label: "find dates" };
  return { href: album.source_url && album.source === "curator" ? album.source_url : album.spotify_url || spotifySearchUrl(album), label: "play" };
}

export function UpNextRow({ album, kind = "listen" }: { album: Album; kind?: Crate }) {
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const [gone, setGone] = useState(false);
  const router = useRouter();
  if (gone) return null;
  const go = action(album, kind);

  return (
    <div className="flex items-center gap-3 px-5 py-3">
      <Link href={`/album/${album.id}`} className="w-14 shrink-0">
        <Cover album={album} thumb />
      </Link>
      <Link href={`/album/${album.id}`} className="min-w-0 flex-1">
        <p className="truncate font-medium">{kind === "live" ? album.artist : album.title}</p>
        <p className="truncate text-sm text-mute">{kind === "live" ? `from ${album.title}` : `${album.artist}${album.year ? ` · ${album.year}` : ""}`}</p>
      </Link>
      <a href={go.href} target="_blank" rel="noreferrer" className="flex h-9 shrink-0 items-center rounded-full border border-line px-3 text-sm">
        {go.label}
      </a>
      {kind === "listen" && (
        <button onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-full bg-paper px-3.5 text-sm font-medium text-ink">
          Rate
        </button>
      )}
      <button
        aria-label={`Remove ${album.title}`}
        onClick={() =>
          start(async () => {
            setGone(true);
            await toggleListen(album.id, true, kind);
            router.refresh();
          })
        }
        className="flex h-9 w-7 shrink-0 items-center justify-center text-mute"
      >
        ✕
      </button>
      {open && <Portal><LogSheet album={album} onClose={() => setOpen(false)} onSaved={() => setGone(true)} /></Portal>}
    </div>
  );
}
