"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import type { Album } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { LogSheet } from "@/components/LogSheet";

const RECENT_KEY = "curated:recent-searches";

function readRecent(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
  } catch {
    return [];
  }
}

export function SearchClient() {
  const params = useSearchParams();
  const router = useRouter();
  const logMode = params.get("log") === "1";
  const [q, setQ] = useState(params.get("q") ?? "");
  const [results, setResults] = useState<Album[]>([]);
  const [loading, setLoading] = useState(false);
  const [logging, setLogging] = useState<Album | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRecent(readRecent());
    if (logMode) input.current?.focus();
  }, [logMode]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const json = await res.json();
        setResults(json.albums ?? []);
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  function remember(term: string) {
    const next = [term, ...readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 6);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
    setRecent(next);
  }

  function pick(a: Album) {
    if (q.trim()) remember(q.trim());
    if (logMode) setLogging(a);
    else router.push(`/album/${a.id}`);
  }

  return (
    <main>
      <header className="safe-top sticky top-0 z-20 bg-ink/90 px-5 pb-3 backdrop-blur-xl">
        <h1 className="pt-3 font-display text-[34px] leading-tight">{logMode ? "What did you play?" : "Find an album"}</h1>
        <div className="relative mt-3">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-mute" width="20" height="20" viewBox="0 0 24 24" aria-hidden>
            <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4 4" />
            </g>
          </svg>
          <label htmlFor="q" className="sr-only">
            Search albums and EPs
          </label>
          <input
            id="q"
            ref={input}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Album or artist"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-14 w-full rounded-2xl border border-line bg-panel pl-12 pr-4 text-paper placeholder:text-mute/70 focus:border-gold focus:outline-none"
          />
          {loading && <span className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-mute border-t-transparent" />}
        </div>
      </header>

      {q.trim().length < 2 ? (
        <div className="px-5 pt-2">
          {recent.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-mute">Recent searches</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {recent.map((r) => (
                  <button key={r} onClick={() => setQ(r)} className="h-10 rounded-full bg-panel px-4 text-sm">
                    {r}
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="mt-8 text-center text-sm text-mute">Search millions of albums and EPs. Singles are left out.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 px-5 pt-2 sm:grid-cols-3">
          {results.map((a) => (
            <div key={a.id} className="group relative">
              <button onClick={() => pick(a)} className="block w-full text-left transition active:scale-[.97]">
                <Cover album={a} className="shadow-lg" />
                <p className="mt-2 line-clamp-2 text-[15px] font-semibold leading-snug">{a.title}</p>
                <p className="truncate text-sm text-mute">
                  {a.artist}
                  {a.year ? ` · ${a.year}` : ""}
                </p>
              </button>
              <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-paper backdrop-blur">
                {a.kind}
              </span>
              {!logMode && (
                <button
                  onClick={() => setLogging(a)}
                  aria-label={`Log ${a.title}`}
                  className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-gold text-ink shadow-lg"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
          ))}
          {!loading && results.length === 0 && <p className="col-span-full pt-6 text-center text-mute">Nothing found. Try the artist&apos;s name.</p>}
        </div>
      )}

      {logging && (
        <LogSheet
          album={logging}
          onClose={() => setLogging(null)}
          onSaved={() => {
            setToast(`Logged ${logging.title}`);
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
