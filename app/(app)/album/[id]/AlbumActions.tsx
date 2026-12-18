"use client";

import { useOptimistic, useState, useTransition } from "react";
import type { Album, Log } from "@/lib/types";
import { toggleListen } from "@/app/actions";
import { LogSheet } from "@/components/LogSheet";
import { Stars } from "@/components/Stars";
import { SuggestButton } from "@/components/SuggestButton";

export function AlbumActions({
  album,
  myLog,
  onList,
  spotifyUrl,
  meId,
  autoRate = false,
}: {
  album: Album;
  myLog: Log | null;
  onList: boolean;
  spotifyUrl: string;
  meId: string;
  autoRate?: boolean;
}) {
  const [open, setOpen] = useState<"new" | "edit" | null>(autoRate && !myLog ? "new" : null);
  // Curator-added records play where they came from (SoundCloud, Bandcamp…); others on Spotify.
  const apple = /^\d+$/.test(album.id);
  const external = album.source === "curator" && album.source_url;
  const playUrl = external ? album.source_url! : spotifyUrl;
  const playName = external ? sourceName(album.source_url!) : "Spotify";
  const [listed, setListed] = useOptimistic(onList);
  const [, start] = useTransition();

  return (
    <>
      {myLog && (
        <button onClick={() => setOpen("edit")} className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-panel/80 px-4 py-2 text-sm backdrop-blur">
          <span className="text-mute">You</span>
          {myLog.rating ? <Stars value={Number(myLog.rating)} /> : <span>listened</span>}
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
        <button
          onClick={() =>
            start(async () => {
              setListed(!listed);
              await toggleListen(album.id, listed);
            })
          }
          aria-pressed={listed}
          aria-label={listed ? "Saved for later" : "Save for later"}
          className={`flex h-14 w-14 items-center justify-center rounded-2xl transition ${listed ? "bg-mint text-ink" : "bg-panel/80 text-paper backdrop-blur"}`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
            <path d="M6 3h12v18l-6-4-6 4z" fill={listed ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </button>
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
      <SuggestButton
        album={album}
        meId={meId}
        label="Suggest to a curator"
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-paper/20 bg-panel/70 text-[15px] backdrop-blur"
      />
      <p className="mt-2 text-center text-xs text-mute">
        {listed ? "Saved for later" : "Bookmark to save it for later"} ·{" "}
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

      {open && <LogSheet album={album} existing={open === "edit" ? myLog : null} onClose={() => setOpen(null)} />}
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
