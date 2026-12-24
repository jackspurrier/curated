"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album } from "@/lib/types";
import { tagLog } from "@/app/actions";
import { forGenre, themesIn } from "@/lib/themes";
import { Cover } from "./Cover";
import { Sheet } from "./Sheet";
import { TagPicker } from "./TagPicker";

export type Untagged = { logId: string; review: string; album: Album };

/** Go back through records rated before the taps existed, one at a time. */
export function TagCatchUp({ rows }: { rows: Untagged[] }) {
  const [open, setOpen] = useState(false);
  // Fixed when the sheet opens, so saving one doesn't reshuffle the rest.
  const [list, setList] = useState<Untagged[]>([]);
  const router = useRouter();
  const close = () => {
    setOpen(false);
    router.refresh();
  };
  return (
    <>
      <button
        onClick={() => {
          setList(rows);
          setOpen(true);
        }}
        className="flex w-full items-center justify-between gap-3 rounded-2xl bg-panel px-4 py-3.5 text-left"
      >
        <span>
          <span className="block font-medium">what got you?</span>
          <span className="block text-sm text-mute">
            {rows.length} {rows.length === 1 ? "record" : "records"} to tag. It shows what you go for, and sharpens your picks.
          </span>
        </span>
        <span aria-hidden className="font-display text-xl">→</span>
      </button>
      {open && (
        <Sheet label="What got you?" onClose={close}>
          <Run list={list} onDone={close} />
        </Sheet>
      )}
    </>
  );
}

function Run({ list, onDone }: { list: Untagged[]; onDone: () => void }) {
  const [i, setI] = useState(0);
  const it = list[i];
  if (!it)
    return (
      <div className="py-8 text-center">
        <p className="font-display text-[24px]">All tagged.</p>
        <button onClick={onDone} className="mt-5 h-14 w-full rounded-full bg-paper font-medium text-ink">
          See my shelf
        </button>
      </div>
    );
  return <One key={it.logId} it={it} n={i + 1} of={list.length} next={() => setI(i + 1)} />;
}

function One({ it, n, of, next }: { it: Untagged; n: number; of: number; next: () => void }) {
  // Whatever the review already says is picked to start with.
  const said = [...themesIn(it.review)].slice(0, 5);
  const [tags, setTags] = useState<string[]>(said);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <div>
      <div className="flex items-center gap-4">
        <Cover album={it.album} className="w-24 shrink-0 shadow-lg" thumb />
        <div className="min-w-0 flex-1">
          <p className="text-sm tabular-nums text-mute">
            {n} of {of}
          </p>
          <p className="line-clamp-2 font-display text-[22px] leading-tight">{it.album.title}</p>
          <p className="truncate text-sm text-mute">{it.album.artist}</p>
        </div>
      </div>
      <div className="mt-5">
        <TagPicker value={tags} onChange={setTags} suggested={[...new Set([...said, ...forGenre(it.album.genre)])].slice(0, 9)} />
      </div>
      {error && <p className="mt-3 text-sm text-coral">{error}</p>}
      <div className="mt-5 grid grid-cols-[1fr_2fr] gap-2">
        <button onClick={next} disabled={busy} className="h-14 rounded-full border border-line">
          skip
        </button>
        <button
          disabled={busy || !tags.length}
          onClick={() =>
            start(async () => {
              const r = await tagLog(it.logId, tags).catch(() => ({ error: "That didn't save. Try again." }));
              if ("error" in r && r.error) return setError(r.error);
              next();
            })
          }
          className="h-14 rounded-full bg-paper font-medium text-ink disabled:opacity-40"
        >
          {busy ? "Saving…" : n === of ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  );
}
