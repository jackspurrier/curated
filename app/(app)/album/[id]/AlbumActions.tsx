"use client";

import { Portal } from "@/components/Portal";
import { useState } from "react";
import Link from "next/link";
import type { Album, Log } from "@/lib/types";
import { LogSheet } from "@/components/LogSheet";
import { Score } from "@/components/Stars";
import { SuggestButton } from "@/components/SuggestButton";
import { SaveMenu } from "@/components/SaveMenu";
import { useCrate } from "@/components/CrateProvider";

export function AlbumActions({
  album,
  myLog,
  wantVinyl = 0,
  wantLive = 0,
  spotifyUrl,
  meId,
  autoRate = false,
}: {
  album: Album;
  myLog: Log | null;
  wantVinyl?: number;
  wantLive?: number;
  spotifyUrl: string;
  meId: string;
  autoRate?: boolean;
}) {
  const onList = useCrate(album.id).on.length > 0;
  const [open, setOpen] = useState<"new" | "edit" | null>(autoRate && !myLog ? "new" : null);
  // Curator-added records play where they came from (SoundCloud, Bandcamp…); others on Spotify.
  const apple = /^\d+$/.test(album.id);
  const external = album.source === "curator" && album.source_url;
  const playUrl = external ? album.source_url! : spotifyUrl;
  const playName = external ? sourceName(album.source_url!) : "Spotify";

  return (
    <>
      {myLog && (
        <button onClick={() => setOpen("edit")} className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-panel/80 px-4 py-2 text-sm backdrop-blur">
          <span className="text-mute">You</span>
          {myLog.rating ? <Score log={myLog} /> : <span>listened</span>}
          {myLog.loved && <span className="text-coral">♥</span>}
          <span className="text-mute">· edit</span>
        </button>
      )}

      <div className="mt-5 grid grid-cols-[1fr_auto_auto] gap-2">
        <button
          onClick={() => setOpen("new")}
          className="h-14 rounded-2xl bg-gold font-semibold text-ink transition active:scale-[.98]"
        >
          {myLog ? "Rate again" : "Rate it"}
        </button>
        <SaveMenu albumId={album.id} title={album.title} artist={album.artist} wantVinyl={wantVinyl} wantLive={wantLive} />

        <a
          href={playUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Play on ${playName}`}
          className={`flex h-14 w-14 items-center justify-center rounded-2xl ${playName === "Spotify" ? "bg-[#1ed760] text-ink" : "bg-paper text-ink"}`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
            <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
          </svg>
        </a>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
      <SuggestButton
        album={album}
        meId={meId}
        label="put them on"
        className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-paper/20 bg-panel/70 text-[15px] backdrop-blur"
      />
        <Link href={`/clash/new?a=${album.id}`} className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-paper/20 bg-panel/70 text-[15px] backdrop-blur">
          clash it
        </Link>
      </div>
      <p className="mt-2 text-center text-xs text-mute">
        {onList ? "In your crate" : "Tap the crate to queue it, want the vinyl or see them live"} ·{" "}
        <a href={playUrl} target="_blank" rel="noreferrer" className="text-paper/80 underline-offset-2 hover:underline">
          Play on {playName}
        </a>
        {playName !== "Spotify" && (
          <>
            {" "}
            ·{" "}
            <a href={spotifyUrl} target="_blank" rel="noreferrer" className="text-paper/80 underline-offset-2 hover:underline">
              Spotify
            </a>
          </>
        )}
        {apple && (
          <>
            {" "}
            ·{" "}
            <a href={`https://music.apple.com/album/${album.id}`} target="_blank" rel="noreferrer" className="text-paper/80 underline-offset-2 hover:underline">
              Apple Music
            </a>
          </>
        )}
      </p>

      {open && <Portal><LogSheet album={album} existing={open === "edit" ? myLog : null} onClose={() => setOpen(null)} /></Portal>}
    </>
  );
}

function sourceName(url: string) {
  const h = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  })();
  if (h.includes("soundcloud")) return "SoundCloud";
  if (h.includes("bandcamp")) return "Bandcamp";
  if (h.includes("youtu")) return "YouTube";
  if (h.includes("discogs")) return "Discogs";
  if (h.includes("spotify")) return "Spotify";
  if (h.includes("apple")) return "Apple Music";
  return "the web";
}
