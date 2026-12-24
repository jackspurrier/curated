"use client";

import { Portal } from "@/components/Portal";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album, Log } from "@/lib/types";
import { deleteLog } from "@/app/actions";
import { LogSheet } from "./LogSheet";
import { ReportSheet } from "./ReportSheet";

/** The ··· on your own logs: edit (opens the log sheet) or delete (asks once). */
export function LogMenu({ log, album, afterDelete, mine = true }: { log: Log; album: Album; afterDelete?: string; mine?: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setOpen(false);
        setConfirming(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function remove() {
    start(async () => {
      await deleteLog(log.id);
      setOpen(false);
      if (afterDelete) router.replace(afterDelete);
      else router.refresh();
    });
  }

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => {
          setOpen(!open);
          setConfirming(false);
        }}
        aria-label={mine ? "Edit or delete this rating" : "More options"}
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full text-mute transition active:bg-ink"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
          <g fill="currentColor">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </g>
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-30 w-48 animate-fade overflow-hidden rounded-xl border border-line bg-panel shadow-[0_12px_32px_-12px_rgba(0,0,0,.25)]">
          {!mine ? (
            <button
              onClick={() => {
                setOpen(false);
                setReporting(true);
              }}
              className="block h-12 w-full px-4 text-left text-[15px] active:bg-ink"
            >
              Report this review
            </button>
          ) : confirming ? (
            <div className="p-3">
              <p className="text-sm">Delete this rating? Its reactions and replies go too.</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => setConfirming(false)} className="h-9 flex-1 rounded-full border border-line text-sm">
                  Cancel
                </button>
                <button onClick={remove} disabled={pending} className="h-9 flex-1 rounded-full bg-coral text-sm font-medium text-white disabled:opacity-60">
                  {pending ? "…" : "Delete"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                onClick={() => {
                  setOpen(false);
                  setEditing(true);
                }}
                className="block h-12 w-full px-4 text-left text-[15px] active:bg-ink"
              >
                Edit rating &amp; review
              </button>
              <button onClick={() => setConfirming(true)} className="block h-12 w-full border-t border-line px-4 text-left text-[15px] text-coral active:bg-ink">
                Delete
              </button>
            </>
          )}
        </div>
      )}

      {editing && <Portal><LogSheet album={album} existing={log} onClose={() => setEditing(false)} /></Portal>}
      {reporting && <Portal><ReportSheet what="this review" targetUser={log.user_id} logId={log.id} onClose={() => setReporting(false)} /></Portal>}
    </div>
  );
}
