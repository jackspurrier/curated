import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { Album } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { UpNextRow } from "./UpNextRow";
import { SuggestionCard, type SuggestionRow } from "./SuggestionCard";

export const dynamic = "force-dynamic";

type Crate = "listen" | "vinyl" | "live";
const CRATES: { k: Crate; label: string; blurb: string; empty: string }[] = [
  { k: "listen", label: "queued", blurb: "To listen to. Rate one and it drops off.", empty: "Nothing queued. Tap the crate on any album." },
  { k: "vinyl", label: "vinyl", blurb: "Records you want on the shelf.", empty: "No vinyl wishlist yet. Tap the crate on an album, then add to vinyl." },
  { k: "live", label: "live", blurb: "Artists you want to see live.", empty: "No one to see yet. Tap the crate on an album, then add to watch live." },
];
type Row = { album_id: string; kind: Crate; added_at: string; albums: Album };

export default async function Saved({ searchParams }: { searchParams: Promise<{ crate?: string }> }) {
  const { crate: param } = await searchParams;
  const crate: Crate = param === "vinyl" || param === "live" ? param : "listen";
  const { supabase, profile } = await getMe();
  const me = profile!.id;

  const [{ data: mine }, { data: others }, { data: suggested }] = await Promise.all([
    supabase.from("listen_list").select("album_id, kind, added_at, albums(*)").eq("user_id", me).neq("kind", "own").order("added_at", { ascending: false }),
    supabase
      .from("listen_list")
      .select("album_id, kind, added_at, albums(*), profiles!listen_list_user_id_fkey(display_name)")
      .neq("user_id", me)
      .eq("kind", crate)
      .order("added_at", { ascending: false })
      .limit(40),
    crate === "listen"
      ? supabase
          .from("suggestions")
          .select("id, note, created_at, album_id, albums(*), profiles!suggestions_from_user_fkey(display_name, hue, username, og, resident, vip)")
          .eq("to_user", me)
          .eq("status", "new")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const rows = (mine ?? []) as unknown as Row[];
  const counts = { listen: 0, vinyl: 0, live: 0 } as Record<Crate, number>;
  for (const r of rows) counts[r.kind]++;
  const list = rows.filter((r) => r.kind === crate).map((r) => r.albums);
  const suggestions = (suggested ?? []) as unknown as SuggestionRow[];
  const mineIds = new Set(list.map((a) => a.id));
  const seen = new Set<string>();
  const theirs = ((others ?? []) as unknown as (Row & { profiles: { display_name: string } })[]).filter(
    (r) => !mineIds.has(r.album_id) && !seen.has(r.album_id) && seen.add(r.album_id)
  );
  const info = CRATES.find((c) => c.k === crate)!;

  return (
    <main>
      <header className="safe-top px-5 pt-4">
        <h1 className="font-display text-[34px] leading-tight">crate</h1>
        <nav className="mt-3 grid grid-cols-3 gap-2" aria-label="Crates">
          {CRATES.map((c) => (
            <Link
              key={c.k}
              href={c.k === "listen" ? "/listen" : `/listen?crate=${c.k}`}
              replace
              scroll={false}
              aria-current={crate === c.k ? "page" : undefined}
              className={`border-t-2 pt-2 ${crate === c.k ? "border-paper" : "border-line text-mute"}`}
            >
              <span className="flex h-10 items-center">
                {rows.filter((r) => r.kind === c.k).slice(0, 3).map((r, i) => (
                  <span key={r.album_id} className="relative w-10 shadow-sm" style={{ marginLeft: i ? -20 : 0, zIndex: 3 - i }}>
                    <Cover album={r.albums} thumb />
                  </span>
                ))}
                {counts[c.k] === 0 && <span className="h-10 w-10 rounded-md border border-dashed border-line" />}
              </span>
              <span className="mt-2 block text-sm">
                <span className="tabular-nums">{counts[c.k]}</span> {c.label}
              </span>
            </Link>
          ))}
        </nav>
        <p className="mt-4 text-sm text-mute">{info.blurb}</p>
        {crate === "live" && (
          <Link href="/gigs" className="mt-3 flex h-12 items-center justify-between rounded-2xl bg-panel px-4 text-[15px]">
            gigs: who's going out <span aria-hidden>→</span>
          </Link>
        )}
      </header>

      {suggestions.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-3 px-5 text-sm text-mute">people are putting you on</h2>
          {suggestions.map((x) => (
            <SuggestionCard key={x.id} s={x} />
          ))}
        </section>
      )}

      {list.length === 0 ? (
        <p className="mx-5 mt-5 rounded-2xl bg-panel p-5 text-paper/85">{info.empty}</p>
      ) : (
        <div className="mt-2">
          {list.map((a) => (
            <UpNextRow key={a.id} album={a} kind={crate} />
          ))}
        </div>
      )}

      {theirs.length > 0 && (
        <section className="mt-8">
          <h2 className="px-5 text-sm text-mute">in curators&apos; {crate === "listen" ? "queues" : crate === "vinyl" ? "vinyl wishlists" : "live lists"}</h2>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-5 pb-2">
            {theirs.map((r) => (
              <Link key={r.album_id} href={`/album/${r.album_id}`} className="w-[120px] shrink-0">
                <Cover album={r.albums} className="shadow-lg" thumb />
                <p className="mt-2 truncate text-sm font-semibold">{crate === "live" ? r.albums.artist : r.albums.title}</p>
                <p className="truncate text-xs text-mute">{r.profiles.display_name}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
