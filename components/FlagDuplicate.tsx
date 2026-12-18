"use client";

import { useState, useTransition } from "react";
import { flagDuplicate } from "@/app/actions";

/** A quiet way to say "this record is already on curated". Reports get merged by hand. */
export function FlagDuplicate({ albumId }: { albumId: string }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  if (sent) return <p className="px-5 py-6 text-center text-sm text-mute">Thanks. We&apos;ll merge it.</p>;
  if (!open)
    return (
      <p className="px-5 py-6 text-center">
        <button onClick={() => setOpen(true)} className="text-sm text-mute underline underline-offset-2">
          Already on curated under another name?
        </button>
      </p>
    );
  return (
    <form
      className="mx-5 my-6 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          await flagDuplicate(albumId, note);
          setSent(true);
        });
      }}
    >
      <label htmlFor="dup" className="sr-only">
        Which one is it a duplicate of?
      </label>
      <input
        id="dup"
        autoFocus
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Which one? (optional)"
        className="h-11 min-w-0 flex-1 rounded-full border border-line bg-panel px-4 focus:border-paper focus:outline-none"
      />
      <button disabled={pending} className="h-11 rounded-full bg-paper px-4 text-sm font-medium text-ink">
        Report
      </button>
    </form>
  );
}
