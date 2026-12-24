"use client";

import Link from "next/link";
import { useState } from "react";
import type { Album } from "@/lib/types";
import { passOnPick } from "@/app/play";
import { Cover } from "./Cover";

export function PicksRow({ picks }: { picks: { album: Pick<Album, "id" | "title" | "artist" | "artwork_url">; reason: string }[] }) {
  const [gone, setGone] = useState<string[]>([]);
  const shown = picks.filter((p) => !gone.includes(p.album.id));
  if (!shown.length) return null;
  return (
    <section className="mt-8">
      <h2 className="px-5 font-display text-[22px]">putting you on</h2>
      <div className="no-scrollbar mt-3 flex snap-x scroll-pl-5 gap-3 overflow-x-auto px-5 pb-1">
        {shown.map((p, i) => (
          <div key={p.album.id} className="relative w-[284px] shrink-0 snap-start">
            <Link href={`/album/${p.album.id}`} className="flex h-full gap-3 rounded-3xl bg-panel p-3 pr-9 transition active:scale-[.98]">
              <Cover album={p.album} className="w-[84px] shrink-0 self-start" thumb />
              <span className="flex min-w-0 flex-1 flex-col">
                {i === 0 && <span className="text-[11px] text-mute">today&apos;s pick</span>}
                <span className="line-clamp-1 text-[15px] font-semibold leading-tight">{p.album.title}</span>
                <span className="truncate text-sm text-mute">{p.album.artist}</span>
                <span className="mt-auto line-clamp-3 pt-1 text-[13px] leading-snug text-paper/80">{p.reason}</span>
              </span>
            </Link>
            <button
              onClick={() => {
                setGone((g) => [...g, p.album.id]);
                passOnPick(p.album.id).catch(() => {});
              }}
              aria-label={`Not for me: ${p.album.title}`}
              className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-mute"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
