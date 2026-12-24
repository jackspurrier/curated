"use client";

import { useEffect, useState } from "react";
import { gigListings, type Listing } from "@/app/play";
import { GigButton } from "@/components/GigSheet";
import { nice } from "@/lib/week";

/** Dates for artists you rate or want to see. Hidden until a listings key is set up. */
export function Listings({ today, meId, known }: { today: string; meId: string; known: string[] }) {
  const [rows, setRows] = useState<Listing[] | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    gigListings().then((r) => live && setRows(r)).catch(() => live && setRows(null));
    return () => {
      live = false;
    };
  }, []);
  if (rows === null) return null;
  const fresh = rows?.filter((r) => !known.includes(`tm_${r.id}`));
  return (
    <section className="mt-8">
      <h2 className="px-5 font-display text-[22px]">your artists on tour</h2>
      {!fresh ? (
        <p className="px-5 text-sm text-mute">Checking dates…</p>
      ) : fresh.length === 0 ? (
        <p className="px-5 text-sm text-mute">No UK dates listed for artists you rate. Add someone to your live crate to look out for them.</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {fresh.map((l) => (
            <li key={l.id} className="flex items-center gap-4 px-5 py-3">
              <span className="w-11 shrink-0 text-center">
                <span className="block font-display text-[24px] leading-none tabular-nums">{nice(l.date, { day: "numeric" })}</span>
                <span className="text-xs text-mute">{nice(l.date, { month: "short" })}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{l.artist}</span>
                <span className="block truncate text-sm text-mute">{[l.venue, l.city].filter(Boolean).join(", ")}</span>
                {l.url && (
                  <a href={l.url} target="_blank" rel="noreferrer" className="inline-block py-1 text-sm underline underline-offset-2">
                    Tickets at Ticketmaster
                  </a>
                )}
              </span>
              <GigButton label="going?" listing={l} today={today} meId={meId} className="h-11 shrink-0 rounded-full border border-line px-4 text-sm" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
