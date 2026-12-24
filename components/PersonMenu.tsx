"use client";

import { Portal } from "@/components/Portal";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setBlock } from "@/app/actions";
import { setSuper } from "@/app/play";
import { ReportSheet } from "./ReportSheet";

/** The ··· on someone else's profile: report them, or block / unblock. */
export function PersonMenu({ personId, name, blocked, admin = false, vip = false }: { personId: string; name: string; blocked: boolean; admin?: boolean; vip?: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setOpen(false);
        setConfirm(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const first = name.split(" ")[0];
  function toggleBlock() {
    start(async () => {
      await setBlock(personId, !blocked);
      setOpen(false);
      setConfirm(false);
      router.refresh();
    });
  }

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen(!open)} aria-label={`More options for ${name}`} aria-expanded={open} className="flex h-10 w-10 items-center justify-center rounded-full border border-paper/15 text-mute">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <g fill="currentColor">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </g>
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-60 animate-fade overflow-hidden rounded-xl border border-line bg-panel shadow-[0_12px_32px_-12px_rgba(0,0,0,.25)]">
          {confirm ? (
            <div className="p-3">
              <p className="text-sm">
                Block {first}? You won&apos;t see their posts or replies, they can&apos;t reply to you, tag you or put you on to albums, and you stop being each other&apos;s selectors. They aren&apos;t told.
              </p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setConfirm(false)} className="h-9 flex-1 rounded-full border border-line text-sm">
                  Cancel
                </button>
                <button onClick={toggleBlock} disabled={pending} className="h-9 flex-1 rounded-full bg-coral text-sm font-medium text-white">
                  Block
                </button>
              </div>
            </div>
          ) : (
            <>
              {admin && (
                <button
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      await setSuper(personId, !vip);
                      setOpen(false);
                      router.refresh();
                    })
                  }
                  className="block h-12 w-full border-b border-line px-4 text-left text-[15px] active:bg-ink"
                >
                  {vip ? "Take back super user" : "Make super user"}
                </button>
              )}
              <button
                onClick={() => {
                  setOpen(false);
                  setReporting(true);
                }}
                className="block h-12 w-full px-4 text-left text-[15px] active:bg-ink"
              >
                Report {first}
              </button>
              {blocked ? (
                <button onClick={toggleBlock} disabled={pending} className="block h-12 w-full border-t border-line px-4 text-left text-[15px] active:bg-ink">
                  Unblock {first}
                </button>
              ) : (
                <button onClick={() => setConfirm(true)} className="block h-12 w-full border-t border-line px-4 text-left text-[15px] text-coral active:bg-ink">
                  Block {first}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {reporting && <Portal><ReportSheet what={first} targetUser={personId} onClose={() => setReporting(false)} /></Portal>}
    </div>
  );
}
