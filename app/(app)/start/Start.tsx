"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Album } from "@/lib/types";
import { saveLog } from "@/app/actions";
import { search } from "@/lib/itunes";
import { forGenre } from "@/lib/themes";
import { Cover } from "@/components/Cover";
import { StarInput } from "@/components/Stars";
import { TagPicker } from "@/components/TagPicker";
import { useWall } from "@/components/useWall";

const WANT = 5;
const day = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/** The first minute: tap five albums you love, give them stars, and your shelf's up. */
export function Start({ crew, have, username }: { crew: Album[]; have: string[]; username: string }) {
  const [first] = useState(crew);
  const wall = useWall(first, have);
  const [picked, setPicked] = useState<Album[]>([]);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Album[] | null>(null);
  const [rating, setRating] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setFound(null);
    let live = true;
    const t = setTimeout(() => {
      search(term)
        .catch(async () => (await fetch(`/api/search?q=${encodeURIComponent(term)}`)).json())
        .then((r) => live && setFound(r.albums ?? []))
        .catch(() => {});
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const { more } = wall;
  useEffect(() => {
    if (!end.current) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && more(), { rootMargin: "600px" });
    io.observe(end.current);
    return () => io.disconnect();
  }, [more, rating]);

  if (rating) return <Run albums={picked} username={username} />;
  const list = found ?? wall.albums;
  const on = (a: Album) => picked.some((p) => p.id === a.id);
  const left = WANT - picked.length;
  return (
    <main className="pb-24">
      <header className="safe-top sticky top-0 z-20 bg-ink/90 px-5 pb-3 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3 pt-3">
          <h1 className="font-display text-[30px] leading-tight">tap five albums you love</h1>
          <Link href="/" className="shrink-0 py-2 text-sm text-mute">
            later
          </Link>
        </div>
        <label htmlFor="sq" className="sr-only">
          Find an album
        </label>
        <input id="sq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Not here? Search for it" className="mt-2 h-12 w-full rounded-full border border-line bg-panel px-5 focus:border-paper focus:outline-none" />
      </header>
      <div className="grid grid-cols-3 gap-2.5 px-5 pt-1">
        {list.map((a) => (
          <button
            key={a.id}
            aria-pressed={on(a)}
            aria-label={`${a.title} by ${a.artist}`}
            onClick={() => {
              navigator.vibrate?.(6);
              if (on(a)) setPicked(picked.filter((p) => p.id !== a.id));
              else {
                setPicked([...picked, a]);
                if (found) setQ("");
              }
            }}
            className="relative min-w-0 text-left transition active:scale-95"
          >
            <Cover album={a} thumb className={on(a) ? "opacity-40" : ""} />
            {on(a) && (
              <span className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-paper text-sm text-ink" aria-hidden>
                {picked.findIndex((p) => p.id === a.id) + 1}
              </span>
            )}
          </button>
        ))}
      </div>
      {found && !found.length && <p className="px-5 pt-6 text-center text-mute">Nothing by that name.</p>}
      {!found && wall.loading && <p className="py-6 text-center text-sm text-mute">Fetching more…</p>}
      <div ref={end} />
      <div className="fixed inset-x-0 bottom-[88px] z-30 mx-auto max-w-xl px-5">
        <button onClick={() => setRating(true)} disabled={!picked.length} className="h-14 w-full rounded-full bg-paper font-medium text-ink shadow-xl disabled:opacity-0">
          {left > 0 ? `${left} more, or carry on` : "Put them on my shelf"}
        </button>
      </div>
    </main>
  );
}

function Run({ albums, username }: { albums: Album[]; username: string }) {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [stars, setStars] = useState<number | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const a = albums[i];
  const suggested = useMemo(() => forGenre(a?.genre), [a]);
  useEffect(() => {
    if (!a) router.replace(`/u/${username}`);
  }, [a, router, username]);
  if (!a) return <main className="flex min-h-[70dvh] items-center justify-center text-mute">Putting up your shelf…</main>;
  function save() {
    setError("");
    start(async () => {
      const r = await saveLog({ albumId: a.id, rating: stars, loved: true, review: "", listenedOn: day(), relisten: false, tags }).catch(() => ({ error: "That didn't save. Try again." }));
      if ("error" in r && r.error) return setError(r.error);
      setStars(null);
      setTags([]);
      setI(i + 1);
      window.scrollTo(0, 0);
    });
  }
  return (
    <main className="safe-top px-5 pb-8 pt-4">
      <div className="flex gap-1.5" aria-label={`${i + 1} of ${albums.length}`}>
        {albums.map((x, n) => (
          <span key={x.id} className={`h-1 flex-1 rounded-full ${n <= i ? "bg-paper" : "bg-line"}`} />
        ))}
      </div>
      <div key={a.id} className="animate-fade">
        <Cover album={a} className="mx-auto mt-6 w-[56%] max-w-[240px] shadow-xl" />
        <p className="mt-4 text-center font-display text-[24px] leading-tight">{a.title}</p>
        <p className="text-center text-mute">{a.artist}</p>
        <div className="mt-4">
          <StarInput value={stars} onChange={setStars} />
        </div>
        <div className="mt-3">
          <TagPicker value={tags} onChange={setTags} suggested={suggested} />
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-coral">{error}</p>}
      <button onClick={save} disabled={busy} className="mt-6 h-14 w-full rounded-full bg-paper font-medium text-ink disabled:opacity-60">
        {busy ? "Saving…" : i + 1 === albums.length ? "Show me my shelf" : stars ? "Next" : "Skip the stars"}
      </button>
    </main>
  );
}
