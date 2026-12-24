"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Notes } from "@/lib/wikipedia";
import { HOLES, holeUrl } from "@/lib/hole";
import { loadNotes } from "@/app/actions";

type Related = { id: string; title: string; artist: string; artwork_url: string | null; producer: string };

/**
 * The story behind a record. The page never waits for this: a saved copy shows at once,
 * otherwise it's looked up after the page appears. Nothing found, nothing shown.
 */
export function LinerNotes({ albumId, initial, related }: { albumId: string; initial: Notes | null; related: Related[] }) {
  const [notes, setNotes] = useState<Notes | null>(initial);
  const [looking, setLooking] = useState(!initial);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (initial) return;
    let live = true;
    loadNotes(albumId)
      .then((n) => live && setNotes(n))
      .catch(() => {})
      .finally(() => live && setLooking(false));
    return () => {
      live = false;
    };
  }, [albumId, initial]);

  if (looking)
    return (
      <section className="mx-5 mt-3 rounded-3xl bg-panel p-5" aria-busy="true">
        <h2 className="font-display text-[22px]">liner notes</h2>
        <div className="mt-3 animate-pulse space-y-2">
          <div className="h-3 w-full rounded bg-ink" />
          <div className="h-3 w-5/6 rounded bg-ink" />
          <div className="h-3 w-2/3 rounded bg-ink" />
        </div>
      </section>
    );
  if (!notes?.found) return null;

  return (
    <section className="mx-5 mt-3 rounded-3xl bg-panel p-5">
      <h2 className="font-display text-[22px]">liner notes</h2>
      {notes.summary && <p className="mt-2 text-[15px] leading-relaxed text-paper/90">{notes.summary}</p>}

      {notes.facts.length > 0 && (
        <dl className="mt-4 divide-y divide-line border-y border-line text-[15px]">
          {notes.facts.map((f) => (
            <div key={f.label} className="flex gap-3 py-2">
              <dt className="w-[92px] shrink-0 text-mute">{f.label}</dt>
              <dd className="min-w-0 flex-1">
                {f.values.map((v, i) => (
                  <span key={v}>
                    {i > 0 && ", "}
                    {HOLES[f.label] ? (
                      <Link href={holeUrl(f.label, v)} className="underline decoration-line underline-offset-4">
                        {v}
                      </Link>
                    ) : (
                      v
                    )}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {related.length > 0 && (
        <div className="mt-4">
          <p className="text-sm text-mute">same hands on the desk</p>
          <ul className="mt-1.5 space-y-1.5">
            {related.map((r) => (
              <li key={r.id}>
                <Link href={`/album/${r.id}`} className="flex items-center gap-3">
                  {r.artwork_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.artwork_url.replace(/\/\d+x\d+bb\./, "/200x200bb.")} alt="" className="h-11 w-11 rounded-[3px] object-cover" loading="lazy" />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-[15px]">{r.title}</span>
                    <span className="block truncate text-sm text-mute">
                      {r.artist} · also {r.producer}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open &&
        notes.sections.map((s) => (
          <div key={s.heading} className="mt-4">
            <h3 className="text-sm text-mute">{s.heading}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-paper/90">{s.text}</p>
          </div>
        ))}

      {notes.sections.length > 0 && (
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="mt-4 h-10 w-full rounded-full border border-line text-sm">
          {open ? "Fold it away" : `Read on: ${notes.sections.map((s) => s.heading).slice(0, 3).join(", ")}`}
        </button>
      )}
      <p className="mt-3 text-xs text-mute">
        Shortened from{" "}
        <a href={notes.url ?? "https://en.wikipedia.org"} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          {notes.title} on Wikipedia
        </a>
        , by its contributors,{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          CC BY-SA 4.0
        </a>
        .
      </p>
    </section>
  );
}
