"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toggleListen } from "@/app/actions";

export type Crate = "listen" | "vinyl" | "live";

export const CRATES: { k: Crate; label: string; short: string; icon: React.ReactNode }[] = [
  {
    k: "listen",
    label: "Queue it to listen",
    short: "queued",
    icon: (
      <path d="M9 17V5l11-2v12M9 17a3 3 0 11-6 0 3 3 0 016 0zm11-2a3 3 0 11-6 0 3 3 0 016 0z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    ),
  },
  {
    k: "vinyl",
    label: "Buy it on vinyl",
    short: "vinyl",
    icon: (
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="2.5" />
      </g>
    ),
  },
  {
    k: "live",
    label: "See them live",
    short: "live",
    icon: <path d="M3 20h18M6 20V9l6-5 6 5v11M10 20v-5h4v5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  },
];

/**
 * One bookmark, three crates: to listen to, to buy on vinyl, to see live.
 * Tap the bookmark, tick what you want, done.
 */
export function SaveMenu({ albumId, saved, artist, wantVinyl = 0, wantLive = 0 }: { albumId: string; saved: Crate[]; artist: string; wantVinyl?: number; wantLive?: number }) {
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState<Crate[]>(saved);
  const [, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function toggle(k: Crate) {
    const was = on.includes(k);
    setOn(was ? on.filter((x) => x !== k) : [...on, k]);
    if (!was) navigator.vibrate?.(6);
    start(() => toggleListen(albumId, was, k));
  }

  const any = on.length > 0;
  const others: Partial<Record<Crate, string>> = {
    vinyl: wantVinyl ? `${wantVinyl} ${wantVinyl === 1 ? "curator wants" : "curators want"} it too` : undefined,
    live: wantLive ? `${wantLive} ${wantLive === 1 ? "curator wants" : "curators want"} to go too` : undefined,
  };

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={any ? `Saved: ${on.join(", ")}` : "Save it"}
        className={`flex h-14 w-14 items-center justify-center rounded-2xl transition ${any ? "bg-paper text-ink" : "bg-panel/80 text-paper backdrop-blur"}`}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
          <path d="M6 3h12v18l-6-4-6 4z" fill={any ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        {on.length > 1 && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-coral text-[11px] text-white">{on.length}</span>}
      </button>

      {open && (
        <div className="absolute right-0 top-16 z-30 w-64 animate-fade overflow-hidden rounded-xl border border-line bg-panel text-left shadow-[0_12px_32px_-12px_rgba(0,0,0,.3)]">
          <p className="px-4 pb-1 pt-3 text-xs text-mute">save to</p>
          {CRATES.map((c) => {
            const checked = on.includes(c.k);
            return (
              <button key={c.k} onClick={() => toggle(c.k)} role="menuitemcheckbox" aria-checked={checked} className="flex w-full items-center gap-3 px-4 py-3 active:bg-ink">
                <svg width="20" height="20" viewBox="0 0 24 24" className="shrink-0" aria-hidden>
                  {c.icon}
                </svg>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px]">{c.k === "live" ? `See ${artist} live` : c.label}</span>
                  {others[c.k] && <span className="block text-xs text-mute">{others[c.k]}</span>}
                </span>
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${checked ? "border-paper bg-paper text-ink" : "border-line"}`}>
                  {checked && (
                    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
