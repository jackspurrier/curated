import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { FeedLog } from "@/lib/types";
import { LogCard } from "@/components/LogCard";
import { Cover } from "@/components/Cover";
import { Mark } from "@/components/Mark";

export const dynamic = "force-dynamic";

const SELECT = "*, profiles(username, display_name, hue), albums(*), log_likes(user_id), log_comments(count)";

export default async function Feed() {
  const { supabase, profile } = await getMe();
  // "Popular with friends" is what's been logged most this month.
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data }, { data: recent }] = await Promise.all([
    supabase.from("logs").select(SELECT).order("created_at", { ascending: false }).limit(40),
    supabase.from("logs").select("album_id, rating, albums(id, title, artist, artwork_url, kind, year)").gte("created_at", since).limit(400),
  ]);
  const logs = (data ?? []) as FeedLog[];
  const tally = new Map<string, { album: FeedLog["albums"]; n: number; sum: number; rated: number }>();
  for (const r of (recent ?? []) as unknown as { album_id: string; rating: number | null; albums: FeedLog["albums"] }[]) {
    const t = tally.get(r.album_id) ?? { album: r.albums, n: 0, sum: 0, rated: 0 };
    t.n++;
    if (r.rating != null) {
      t.sum += Number(r.rating);
      t.rated++;
    }
    tally.set(r.album_id, t);
  }
  const popular = [...tally.values()].sort((a, b) => b.n - a.n || b.sum / (b.rated || 1) - a.sum / (a.rated || 1)).slice(0, 10);

  return (
    <main>
      <header className="safe-top sticky top-0 z-20 bg-ink/85 backdrop-blur-xl">
        <div className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            <Mark size={26} />
            <span className="font-display text-[28px] leading-none">Curated</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/listen" aria-label="Up next" className="flex h-10 w-10 items-center justify-center rounded-full bg-panel text-paper">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                <path d="M6 3h12v18l-6-4-6 4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </Link>
            <Link href="/invite" className="rounded-full bg-panel px-4 py-2 text-sm font-medium text-paper">
              Invite
            </Link>
          </div>
        </div>
      </header>

      {popular.length > 0 && (
        <section className="pt-2">
          <h2 className="px-5 text-sm font-semibold text-mute">Popular with friends this month</h2>
          <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto px-5 pb-2">
            {popular.map((p) => (
              <Link key={p.album.id} href={`/album/${p.album.id}`} className="w-[128px] shrink-0 snap-start">
                <Cover album={p.album} className="shadow-lg" thumb />
                <p className="mt-2 truncate text-sm font-semibold">{p.album.title}</p>
                <p className="truncate text-xs text-mute">
                  {p.n} {p.n === 1 ? "listen" : "listens"}
                  {p.rated ? ` · ★ ${(p.sum / p.rated).toFixed(1)}` : ""}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-4">
        <h2 className="px-5 text-sm font-semibold text-mute">Latest from friends</h2>
        {logs.length === 0 ? (
          <div className="mx-5 mt-4 rounded-3xl bg-panel p-6">
            <p className="font-display text-3xl leading-tight">
              Hi {profile?.display_name}. <em className="text-gold">What are you listening to?</em>
            </p>
            <p className="mt-2 text-mute">Log your first album and invite a few friends. Their ratings and reviews show up here.</p>
            <div className="mt-5 flex gap-2">
              <Link href="/search?log=1" className="rounded-full bg-gold px-5 py-3 font-semibold text-ink">
                Log an album
              </Link>
              <Link href="/invite" className="rounded-full bg-ink px-5 py-3 font-semibold">
                Invite friends
              </Link>
            </div>
          </div>
        ) : (
          logs.map((l) => <LogCard key={l.id} log={l} meId={profile!.id} />)
        )}
      </section>
    </main>
  );
}
