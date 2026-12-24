"use client";

import { useState } from "react";
import { Sheet } from "./Sheet";
import { ThisOrThat } from "./ThisOrThat";

export function ShelfGame() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-panel px-4 py-3.5 text-left">
        <span>
          <span className="block font-medium">this or that</span>
          <span className="block text-sm text-mute">Settle your ties. Every pick sharpens your scores.</span>
        </span>
        <span aria-hidden className="font-display text-xl">→</span>
      </button>
      {open && (
        <Sheet label="This or that" onClose={() => setOpen(false)}>
          <ThisOrThat onDone={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}
