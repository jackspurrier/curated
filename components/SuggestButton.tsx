"use client";

import { Portal } from "@/components/Portal";
import { useState } from "react";
import type { Album } from "@/lib/types";
import { SuggestSheet } from "./SuggestSheet";

export function SuggestButton({ album, meId, className, label = "Put them on" }: { album: Album; meId: string; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={className ?? "inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm"}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
          <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        {label}
      </button>
      {open && <Portal><SuggestSheet album={album} meId={meId} onClose={() => setOpen(false)} /></Portal>}
    </>
  );
}
