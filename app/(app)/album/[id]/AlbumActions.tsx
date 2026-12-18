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
}: {
  album: Album;
  myLog: Log | null;
  onList: boolean;
  spotifyUrl: string;
  meId: string;
}) {
  const [open, setOpen] = useState<"new" | "edit" | null>(null);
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
          {myLog ? "Log again" : "Rate & log"}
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
          href={spotifyUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Play on Spotify"
          className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1ed760] text-ink"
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
        <a href={spotifyUrl} target="_blank" rel="noreferrer" className="text-paper/80 underline-offset-2 hover:underline">
          Play on Spotify
        </a>{" "}
        ·{" "}
        <a href={`https://music.apple.com/album/${album.id}`} target="_blank" rel="noreferrer" className="text-paper/80 underline-offset-2 hover:underline">
          Apple Music
        </a>
      </p>

      {open && <LogSheet album={album} existing={open === "edit" ? myLog : null} onClose={() => setOpen(null)} />}
    </>
  );
}
