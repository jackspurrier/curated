"use client";

import { useEffect, useState } from "react";
import { useCrate, type Crate } from "./CrateProvider";
import { Portal } from "./Portal";

export type { Crate };

const CRATES: { k: Crate; label: string; hint: string; icon: React.ReactNode }[] = [
  {
    k: "listen",
    label: "Add to listening queue",
    hint: "For your next listen. Rating it clears it.",
    icon: <path d="M9 17V5l11-2v12M9 17a3 3 0 11-6 0 3 3 0 016 0zm11-2a3 3 0 11-6 0 3 3 0 016 0z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  },
  {
    k: "vinyl",
    label: "Add to vinyl",
    hint: "Records you want to buy.",
    icon: (
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="2.5" />
      </g>
    ),
  },
  {
    k: "live",
    label: "Add to watch live",
    hint: "Artists you want to see.",
    icon: <path d="M3 20h18M6 20V9l6-5 6 5v11M10 20v-5h4v5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  },
  {
    k: "own",
    label: "I own this on vinyl",
    hint: "Puts it on your shelf, marked as yours.",
    icon: (
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <rect x="3" y="4" width="13" height="16" />
        <path d="M16 6.5a6 6 0 010 11" />
      </g>
    ),
  },
];

function CrateIcon({ filled, size = 22 }: { filled: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3.5 10h17v9.5a1 1 0 01-1 1h-15a1 1 0 01-1-1z" fill={filled ? "currentColor" : "none"} />
        <path d="M6.5 10V5.5M10 10V4M13.5 10V5M17 10V6" />
        <path d="M9.5 14.5h5" stroke={filled ? "#f6f4f0" : "currentColor"} />
      </g>
    </svg>
  );
}

/**
 * The crate button: opens a sheet from the bottom with four ticks
 * (listening queue, vinyl, watch live, own it). Each tick saves straight away.
 */
export function SaveMenu({
  albumId,
  title,
  artist,
  wantVinyl = 0,
  wantLive = 0,
  small = false,
}: {
  albumId: string;
  title: string;
  artist: string;
  wantVinyl?: number;
  wantLive?: number;
  /** Chip-sized, to sit beside the react button. */
  small?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { on, toggle } = useCrate(albumId);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const any = on.length > 0;
  const others: Partial<Record<Crate, string>> = {
    vinyl: wantVinyl ? `${wantVinyl} ${wantVinyl === 1 ? "curator wants" : "curators want"} it too` : undefined,
    live: wantLive ? `${wantLive} ${wantLive === 1 ? "curator wants" : "curators want"} to go too` : undefined,
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={any ? `In your crate: ${on.join(", ")}. Change` : "Add to your crate"}
        className={
          small
            ? `inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-sm transition active:scale-95 ${any ? "border-paper bg-paper text-ink" : "border-dashed border-line text-mute"}`
            : `relative flex h-14 w-14 items-center justify-center rounded-2xl transition ${any ? "bg-paper text-ink" : "bg-panel/80 text-paper backdrop-blur"}`
        }
      >
        <CrateIcon filled={any} size={small ? 16 : 22} />
        {small && <span>crate</span>}
        {!small && on.length > 1 && <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-coral text-[11px] text-white">{on.length}</span>}
      </button>

      {open && (
        <Portal>
        <div className="fixed inset-0 z-50 flex items-end justify-center text-left" role="dialog" aria-modal="true" aria-label="Add to your crate">
          <button aria-label="Close" className="absolute inset-0 animate-fade bg-paper/25 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="safe-bottom relative w-full max-w-xl animate-rise rounded-t-[20px] bg-panel px-5 pt-3">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            <div className="flex items-center gap-3">
              <span className="text-paper">
                <CrateIcon filled={false} />
              </span>
              <div className="min-w-0">
                <p className="font-display text-[22px] leading-tight">add to your crate</p>
                <p className="truncate text-sm text-mute">
                  {title} · {artist}
                </p>
              </div>
            </div>

            <ul className="mt-4 divide-y divide-line">
              {CRATES.map((c) => {
                const checked = on.includes(c.k);
                return (
                  <li key={c.k}>
                    <button onClick={() => toggle(c.k)} role="menuitemcheckbox" aria-checked={checked} className="flex w-full items-center gap-4 py-4 text-left">
                      <svg width="22" height="22" viewBox="0 0 24 24" className="shrink-0" aria-hidden>
                        {c.icon}
                      </svg>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[17px]">{c.label}</span>
                        <span className="block text-sm text-mute">{others[c.k] ?? c.hint}</span>
                      </span>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] transition ${checked ? "border-paper bg-paper text-ink" : "border-line"}`}>
                        {checked && (
                          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
                            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <button onClick={() => setOpen(false)} className="mt-3 h-14 w-full rounded-full bg-paper font-medium text-ink">
              Done
            </button>
            <div className="h-3" />
          </div>
        </div>
        </Portal>
      )}
    </>
  );
}
