"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import type { Album, Artist } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { LogSheet } from "@/components/LogSheet";
import { AddAlbumSheet } from "@/components/AddAlbumSheet";
import { searchRareFromBrowser } from "@/lib/musicbrainz";
import { search as searchApple } from "@/lib/itunes";
import { addRare } from "@/app/actions";
import { ArtistImage } from "@/components/ArtistImage";
import { Avatar } from "@/components/Avatar";
import { OG } from "@/components/OG";
import { useFriends, type Friend } from "@/components/Mentions";

const RECENT_KEY = "curated:recent-searches";
type Filter = "all" | "LP" | "EP";

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch {
    return [];
  }
}

export function SearchClient({ browse }: { browse?: React.ReactNode }) {
  const params = useSearchParams();
  const router = useRouter();
  const logMode = params.get("log") === "1";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [albums, setAlbums] = useState<Album[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(false);
  const [logging, setLogging] = useState<Album | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [adding, setAdding] = useState<{ title?: string; link?: string } | null>(null);
  const [rare, setRare] = useState<Album[] | null>(null);
  const [rareLoading, setRareLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const friends = useFriends();
  const term = q.trim().toLowerCase().replace(/^@/, "");
  const people = term
    ? friends.filter((f) => f.username.includes(term) || f.display_name.toLowerCase().split(/\s+/).some((w) => w.startsWith(term)) || f.display_name.toLowerCase().startsWith(term))
    : [];

  useEffect(() => {
    setRecent(readRecent());
    if (logMode) input.current?.focus();
  }, [logMode]);

  const isLink = /^https?:\/\/\S+\.\S+/.test(q.trim());

  useEffect(() => {
    const term = q.trim();
    setRare(null);
    if (term.length < 2 || /^https?:\/\//.test(term)) {
      setAlbums([]);
      setArtists([]);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        // Search Apple straight from this phone, so each curator uses their own allowance
        // (Apple allows ~20 searches a minute per connection). Fall back to the server if that fails.
        let json: { albums?: Album[]; artists?: Artist[] };
        try {
          json = await searchApple(term);
        } catch {
          if (ctrl.signal.aborted) return;
          json = await (await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })).json();
        }
        if (ctrl.signal.aborted) return;
        setAlbums(json.albums ?? []);
        setArtists(json.artists ?? []);
        setFilter("all");
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const shown = useMemo(() => (filter === "all" ? albums : albums.filter((a) => a.kind === filter)), [albums, filter]);
  const counts = useMemo(() => ({ LP: albums.filter((a) => a.kind === "LP").length, EP: albums.filter((a) => a.kind === "EP").length }), [albums]);

  function remember(term: string) {
    const next = [term, ...readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 6);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
    setRecent(next);
  }

  async function pick(a: Album) {
    if (q.trim()) remember(q.trim());
    // Rare records are saved first, from what the browser found.
    if (a.id.startsWith("mb_")) {
      const res = await addRare(a);
      if ("error" in res && res.error) return;
      if (res.id && res.id !== a.id) return router.push(`/album/${res.id}`);
    }
    if (logMode) setLogging(a);
    else router.push(`/album/${a.id}`);
  }

  const top = shown[0];
  const rest = shown.slice(1);
  const searching = q.trim().length >= 2 && !isLink;

  async function digRarer() {
    setRareLoading(true);
    try {
      const found = await searchRareFromBrowser(q.trim());
      // Hide anything the main catalogue already showed.
      const shown = new Set(albums.map((a) => `${a.artist}|${a.title}`.toLowerCase()));
      setRare(found.filter((a) => !shown.has(`${a.artist}|${a.title}`.toLowerCase())));
    } catch {
      setRare([]);
    } finally {
      setRareLoading(false);
    }
  }

  return (
    <main>
      <header className="safe-top sticky top-0 z-20 bg-ink/90 px-5 pb-3 backdrop-blur-xl">
        <h1 className="pt-3 font-display text-[34px] leading-tight">{logMode ? "what did you play?" : "dig"}</h1>
        <div className="relative mt-3">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-mute" width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" />
            </g>
          </svg>
          <label htmlFor="q" className="sr-only">
            Search albums, EPs and artists
          </label>
          <input
            id="q"
            ref={input}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Album, artist, curator or a link"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-14 w-full rounded-2xl border border-line bg-panel pl-12 pr-12 text-paper placeholder:text-mute/70 focus:border-gold focus:outline-none"
          />
          {loading ? (
            <span className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-mute border-t-transparent" />
          ) : (
            q && (
              <button onClick={() => setQ("")} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-mute">
                ✕
              </button>
            )
          )}
        </div>
        {searching && albums.length > 0 && (
          <div className="mt-3 flex gap-2" role="tablist" aria-label="Filter results">
            {(
              [
                ["all", `all ${albums.length}`],
                ["LP", `albums ${counts.LP}`],
                ["EP", `eps ${counts.EP}`],
              ] as [Filter, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                role="tab"
                aria-selected={filter === k}
                onClick={() => setFilter(k)}
                className={`h-9 rounded-full px-4 text-sm font-medium transition ${filter === k ? "bg-paper text-ink" : "bg-panel text-mute"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      {!searching ? (
        <div className="px-5 pt-2">
          <Link href="/quick" className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-paper px-4 py-3.5 text-ink">
            <span>
              <span className="block font-medium">rate a stack</span>
              <span className="block text-sm opacity-70">One sleeve at a time. Stars if you know it, swipe if you don&apos;t.</span>
            </span>
            <span aria-hidden className="font-display text-xl">→</span>
          </Link>
          {recent.length > 0 && (
            <>
              <h2 className="text-sm text-mute">recent</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="h-10 rounded-full bg-panel px-4 text-sm">
                    {r}
                  </button>
                ))}
              </div>
            </>
          )}
          {browse}
          {!logMode && friends.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm text-mute">people on curated</h2>
              <ul className="-mx-5 mt-1">
                {friends.map((f) => (
                  <PersonRow key={f.id} f={f} />
                ))}
              </ul>
            </section>
          )}
          <div className="mt-8 rounded-2xl bg-panel p-4 text-sm text-mute">
            <p className="font-medium text-paper">tip</p>
            <p className="mt-1">
              Type the album <em>and</em> the artist to jump straight to it, like &ldquo;blue joni&rdquo; or &ldquo;in rainbows radiohead&rdquo;. Singles, karaoke and
              tribute albums are left out. Friends show up by name or @username.
            </p>
          </div>
        </div>
      ) : (
        <div className="pb-6">
          {people.length > 0 && filter === "all" && (
            <section className="pt-1">
              <h2 className="px-5 text-sm text-mute">people</h2>
              <ul className="mt-1">
                {people.slice(0, 5).map((f) => (
                  <PersonRow key={f.id} f={f} />
                ))}
              </ul>
            </section>
          )}

          {artists.length > 0 && filter === "all" && (
            <section className="pt-1">
              <h2 className="px-5 text-sm font-semibold text-mute">artists</h2>
              <div className="no-scrollbar mt-3 flex gap-4 overflow-x-auto px-5 pb-1">
                {artists.map((a) => (
                  <Link key={a.id} href={`/artist/${a.id}`} onClick={() => remember(q.trim())} className="w-[84px] shrink-0 text-center">
                    <ArtistImage artist={a} size={84} />
                    <p className="mt-2 line-clamp-2 text-[13px] font-semibold leading-tight">{a.name}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {top && (
            <section className="mt-5 px-5">
              <h2 className="text-sm font-semibold text-mute">top result</h2>
              <div className="mt-3 flex items-center gap-4 rounded-3xl bg-panel p-3">
                <button onClick={() => pick(top)} className="w-[104px] shrink-0 transition active:scale-[.97]" aria-label={`Open ${top.title}`}>
                  <Cover album={top} className="shadow-lg" />
                </button>
                <div className="min-w-0 flex-1">
                  <button onClick={() => pick(top)} className="block w-full text-left">
                    <p className="line-clamp-2 font-display text-[24px] leading-tight">{top.title}</p>
                  </button>
                  {top.artist_id ? (
                    <Link href={`/artist/${top.artist_id}`} className="block truncate text-paper/80 underline-offset-2 hover:underline">
                      {top.artist}
                    </Link>
                  ) : (
                    <p className="truncate text-paper/80">{top.artist}</p>
                  )}
                  <p className="mt-0.5 text-sm text-mute">{[top.kind, top.year, top.track_count ? `${top.track_count} tracks` : null].filter(Boolean).join(" · ")}</p>
                  <button
                    onClick={() => setLogging(top)}
                    className="mt-2 h-9 rounded-full bg-gold px-4 text-sm font-semibold text-ink"
                  >
                    {logMode ? "Rate it" : "+ Rate"}
                  </button>
                </div>
              </div>
            </section>
          )}

          {rest.length > 0 && (
            <section className="mt-5">
              <h2 className="px-5 text-sm font-semibold text-mute">{filter === "EP" ? "eps" : filter === "LP" ? "albums" : "more"}</h2>
              <ul className="mt-1">
                {rest.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                    <button onClick={() => pick(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left transition active:opacity-70">
                      <Cover album={a} className="w-14 shrink-0" rounded="rounded" thumb />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{a.title}</span>
                        <span className="block truncate text-sm text-mute">
                          {a.artist}
                          {a.year ? ` · ${a.year}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-line px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-paper/80">{a.kind}</span>
                    </button>
                    <button
                      onClick={() => setLogging(a)}
                      aria-label={`Rate ${a.title}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-panel text-gold"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!loading && albums.length === 0 && artists.length === 0 && people.length === 0 && (
            <p className="px-5 pt-6 text-center text-mute">Nothing in the main catalogue.</p>
          )}

          {rare && (
            <section className="mt-5">
              <h2 className="px-5 text-sm text-mute">rare &amp; vinyl</h2>
              {rare.length === 0 ? (
                <p className="px-5 pt-2 text-sm text-mute">Nothing there either.</p>
              ) : (
                <ul className="mt-1">
                  {rare.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-5 py-2.5">
                      <button onClick={() => pick(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left transition active:opacity-70">
                        <Cover album={a} className="w-14 shrink-0" rounded="rounded" thumb />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{a.title}</span>
                          <span className="block truncate text-sm text-mute">
                            {a.artist}
                            {a.year ? ` · ${a.year}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 rounded bg-line px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-paper/80">{a.kind}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {!loading && (
            <div className="mx-5 mt-6 flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
              <span className="text-mute">Can&apos;t find it?</span>
              <span className="flex gap-2">
                {rare === null && (
                  <button onClick={digRarer} disabled={rareLoading} className="h-9 rounded-full border border-line px-3.5">
                    {rareLoading ? "digging…" : "dig rarer"}
                  </button>
                )}
                <button onClick={() => setAdding({ title: q.trim() })} className="h-9 rounded-full bg-paper px-3.5 font-medium text-ink">
                  add it
                </button>
              </span>
            </div>
          )}
        </div>
      )}

      {isLink && (
        <div className="mx-5 mt-4 rounded-2xl bg-panel p-4">
          <p className="text-[15px]">Add a record from this link?</p>
          <p className="mt-1 truncate text-sm text-mute">{q.trim()}</p>
          <button onClick={() => setAdding({ link: q.trim() })} className="mt-3 h-11 w-full rounded-full bg-paper font-medium text-ink">
            Read the link
          </button>
        </div>
      )}

      {adding && <AddAlbumSheet initial={adding} onClose={() => setAdding(null)} />}

      {logging && (
        <LogSheet
          album={logging}
          onClose={() => setLogging(null)}
          onSaved={() => {
            setToast(`Rated ${logging.title}`);
            setTimeout(() => setToast(""), 2400);
          }}
        />
      )}
      {toast && (
        <div className="fixed inset-x-0 bottom-28 z-40 flex justify-center px-5">
          <Link href="/" className="animate-fade rounded-full bg-paper px-5 py-3 text-sm font-semibold text-ink shadow-2xl">
            {toast} · See feed
          </Link>
        </div>
      )}
    </main>
  );
}

function PersonRow({ f }: { f: Friend }) {
  return (
    <li>
      <Link href={`/u/${f.username}`} className="flex items-center gap-3 px-5 py-2.5 transition active:bg-panel">
        <Avatar name={f.display_name} hue={f.hue} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {f.display_name}
            <OG on={f.og} resident={f.resident} vip={f.vip} />
          </span>
          <span className="block truncate text-sm text-mute">@{f.username}</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" className="text-mute" aria-hidden>
          <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    </li>
  );
}
