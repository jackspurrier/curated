"use client";

import Link from "next/link";
import { useState } from "react";
import type { Album } from "@/lib/types";
import { Cover } from "./Cover";

export type RowItem = { album: Pick<Album, "id" | "title" | "artist" | "artwork_url">; line: string };

/** One row of records, three ways to look at it. */
export function RecordRows({ rows }: { rows: { key: string; label: string; hint: string; empty: string; items: RowItem[] }[] }) {
  const [key, setKey] = useState((rows.find((r) => r.items.length) ?? rows[0]).key);
  const row = rows.find((r) => r.key === key)!;
  return (
    <section className="mt-8">
      <div className="no-scrollbar flex gap-5 overflow-x-auto px-5" role="tablist" aria-label="Records">
        {rows.map((r) => (
          <button
            key={r.key}
            role="tab"
            aria-selected={r.key === key}
            onClick={() => setKey(r.key)}
            className={`shrink-0 whitespace-nowrap border-b-2 pb-1 font-display text-[21px] leading-tight transition ${r.key === key ? "border-paper" : "border-transparent text-mute"}`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <p className="mt-2 px-5 text-sm text-mute">{row.items.length ? row.hint : row.empty}</p>
      {row.items.length > 0 && (
        <div key={key} className="no-scrollbar mt-3 flex snap-x scroll-pl-5 gap-3 overflow-x-auto px-5 pb-1">
          {row.items.map((i) => (
            <Link key={i.album.id} href={`/album/${i.album.id}`} className="w-[132px] shrink-0 snap-start transition active:scale-[.97]">
              <Cover album={i.album} className="shadow-lg" thumb />
              <p className="mt-2 truncate text-sm font-semibold">{i.album.title}</p>
              <p className="truncate text-xs text-paper/75">{i.album.artist}</p>
              <p className="truncate text-xs text-mute">{i.line}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
