"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { MiniAlbum } from "@/lib/rounds";
import { startClash } from "@/app/play";
import { Cover } from "@/components/Cover";

export function NewClash({ first, mine }: { first: MiniAlbum | null; mine: MiniAlbum[] }) {
  const router = useRouter();
  const [picked, setPicked] = useState<MiniAlbum[]>(first ? [first] : []);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<MiniAlbum[] | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  useEffect(() => {
    if (q.trim().length < 2) return setFound(null);
    const stop = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: stop.signal })
        .then((r) => r.json())
        .then((r) => setFound(r.albums ?? []))
        .catch(() => {});
    }, 300);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
  }, [q]);

  const list = (found ?? mine).filter((a) => !picked.some((p) => p.id === a.id)).slice(0, 60);
  return (
    <div className="mt-5 px-5">
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((i) =>
          picked[i] ? (
            <button key={i} onClick={() => setPicked(picked.filter((_, j) => j !== i))} aria-label={`Remove ${picked[i].title}`} className="min-w-0 text-left">
              <Cover album={picked[i]} className="shadow-lg" />
              <span className="mt-1.5 block truncate text-sm font-medium">{picked[i].title}</span>
              <span className="block text-sm text-mute">tap to change</span>
            </button>
          ) : (
            <span key={i} className="flex aspect-square items-center justify-center rounded-md border border-dashed border-paper/30 text-sm text-mute">
              {i ? "second record" : "first record"}
            </span>
          )
        )}
      </div>
      {error && <p className="mt-3 text-sm text-coral">{error}</p>}
      {picked.length === 2 ? (
        <button
          disabled={busy}
          onClick={() =>
            start(async () => {
              const r = await startClash(picked[0].id, picked[1].id);
              if ("error" in r && r.error) return setError(r.error);
              router.replace(`/clash/${r.id}`);
            })
          }
          className="mt-5 h-14 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-60"
        >
          {busy ? "Setting up…" : "Start the clash"}
        </button>
      ) : (
        <>
          <label htmlFor="cq" className="sr-only">
            Find a record
          </label>
          <input id="cq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find any record" className="mt-5 h-12 w-full rounded-full border border-line bg-panel px-5 focus:border-paper focus:outline-none" />
          {!found && mine.length > 0 && <p className="mt-4 text-sm text-mute">or from your shelf</p>}
          {list.length === 0 && <p className="mt-4 text-sm text-mute">{found ? "Nothing by that name." : "Search for a record above."}</p>}
          <div className="mt-3 grid grid-cols-3 gap-3">
            {list.map((a) => (
              <button key={a.id} onClick={() => (setPicked([...picked, a]), setQ(""))} className="min-w-0 text-left">
                <Cover album={a} thumb />
                <span className="mt-1 block truncate text-xs">{a.title}</span>
                <span className="block truncate text-xs text-mute">{a.artist}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
