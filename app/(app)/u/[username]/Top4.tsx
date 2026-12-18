"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album } from "@/lib/types";
import { setTop4 } from "@/app/actions";
import { Cover } from "@/components/Cover";

export function Top4({ isMe, top, options }: { isMe: boolean; top: Album[]; options: Album[] }) {
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<string[]>(top.map((a) => a.id));
  const [pending, start] = useTransition();
  const router = useRouter();

  const slots = Array.from({ length: 5 }, (_, i) => top[i] ?? null);

  if (editing) {
    return (
      <div className="mt-3 rounded-3xl bg-panel p-4">
        <p className="text-sm text-mute">Your all-time top five, in order. Tap to rank. ({picked.length}/5)</p>
        <div className="mt-3 grid max-h-[50vh] grid-cols-4 gap-2 overflow-y-auto">
          {options.map((a) => {
            const n = picked.indexOf(a.id);
            return (
              <button
                key={a.id}
                onClick={() =>
                  setPicked(n >= 0 ? picked.filter((x) => x !== a.id) : picked.length < 5 ? [...picked, a.id] : picked)
                }
                className="relative"
                aria-pressed={n >= 0}
                aria-label={a.title}
              >
                <Cover album={a} className={n >= 0 ? "ring-2 ring-gold" : "opacity-70"} thumb />
                {n >= 0 && (
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-gold text-xs font-bold text-ink">
                    {n + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {options.length === 0 && <p className="py-4 text-center text-mute">Rate some albums first.</p>}
        <div className="mt-4 flex gap-2">
          <button onClick={() => setEditing(false)} className="h-12 flex-1 rounded-2xl bg-ink">
            Cancel
          </button>
          <button
            disabled={pending}
            onClick={() =>
              start(async () => {
                await setTop4(picked);
                setEditing(false);
                router.refresh();
              })
            }
            className="h-12 flex-1 rounded-2xl bg-gold font-semibold text-ink"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-5 gap-1.5">
      {slots.map((a, i) =>
        a ? (
          <Link key={a.id} href={`/album/${a.id}`} className="block">
            <Cover album={a} className="shadow-lg" thumb />
            <span className="mt-1 block text-center text-[11px] tabular-nums text-mute">{i + 1}</span>
          </Link>
        ) : (
          <button
            key={i}
            disabled={!isMe}
            onClick={() => setEditing(true)}
            className="flex aspect-square items-center justify-center self-start rounded-md border border-dashed border-line text-2xl text-line"
            aria-label={isMe ? "Choose a favourite" : "Empty slot"}
          >
            {isMe ? "+" : ""}
          </button>
        )
      )}
      {isMe && top.length > 0 && (
        <button onClick={() => setEditing(true)} className="col-span-5 mt-1 text-left text-sm text-mute underline underline-offset-2">
          Re-rank your top five
        </button>
      )}
    </div>
  );
}
