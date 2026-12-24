import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import { currentRounds } from "@/lib/rounds";
import type { FeedLog } from "@/lib/types";
import { PageHead } from "@/components/PageHead";
import { Cover } from "@/components/Cover";
import { LogCard } from "@/components/LogCard";
import { spotifySearchUrl } from "@/lib/links";
import { nice } from "@/lib/week";
import { WeekThread, type Post } from "./WeekThread";

export const dynamic = "force-dynamic";

export default async function WeekPage() {
  const { supabase, profile } = await getMe();
  const { weekly: w } = await currentRounds(supabase);
  if (!w)
    return (
      <main>
        <PageHead title="record of the week">Rate a few records at four stars or more and the first one goes up.</PageHead>
      </main>
    );
  const [{ data: posts }, { data: logs }, { data: past }] = await Promise.all([
    supabase.from("weekly_posts").select("id, user_id, body, created_at, profiles!weekly_posts_user_id_fkey(username, display_name, hue, og, resident, vip)").eq("week", w.week).order("created_at"),
    supabase
      .from("logs")
      .select("*, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)")
      .eq("album_id", w.album_id)
      .order("created_at", { ascending: false }),
    supabase.from("weekly").select("week, albums(id, title, artist, artwork_url)").lt("week", w.week).order("week", { ascending: false }).limit(20),
  ]);
  const takes = (logs ?? []) as FeedLog[];
  const rated = takes.some((l) => l.user_id === profile!.id);
  const old = (past ?? []) as unknown as { week: string; albums: { id: string; title: string; artist: string; artwork_url: string | null } }[];
  return (
    <main className="pb-6">
      <PageHead title="record of the week">Week of {nice(w.week, { day: "numeric", month: "long" })}. One record, everyone plays it.</PageHead>
      <section className="mt-5 px-5">
        <Link href={`/album/${w.album_id}`} className="mx-auto block w-[70%] max-w-[300px]">
          <Cover album={w.albums} className="shadow-[0_24px_48px_-20px_rgba(0,0,0,.35)]" />
        </Link>
        <p className="mt-4 text-center font-display text-[28px] leading-tight">{w.albums.title}</p>
        <p className="text-center text-mute">{w.albums.artist}</p>
        {w.profiles && (
          <p className="mt-1 text-center text-sm text-mute">
            off{" "}
            <Link href={`/u/${w.profiles.username}`} className="text-paper underline decoration-line underline-offset-2">
              {w.profiles.display_name}
            </Link>
            &apos;s shelf
          </p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <a href={w.albums.spotify_url || spotifySearchUrl(w.albums)} target="_blank" rel="noreferrer" className="flex h-14 items-center justify-center rounded-full border border-paper/25 font-medium">
            Play it
          </a>
          <Link href={`/album/${w.album_id}${rated ? "" : "?rate=1"}`} className="flex h-14 items-center justify-center rounded-full bg-paper font-medium text-ink">
            {rated ? "See the album" : "Rate it"}
          </Link>
        </div>
      </section>
      <WeekThread week={w.week} posts={(posts ?? []) as unknown as Post[]} meId={profile!.id} />
      {takes.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 px-5 font-display text-[22px]">the reviews</h2>
          {takes.map((l) => (
            <LogCard key={l.id} log={l} meId={profile!.id} />
          ))}
        </section>
      )}
      {old.length > 0 && (
        <section className="mt-8">
          <h2 className="px-5 text-sm text-mute">weeks gone by</h2>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-5">
            {old.map((o) => (
              <Link key={o.week} href={`/album/${o.albums.id}`} className="w-[110px] shrink-0">
                <Cover album={o.albums} thumb />
                <span className="mt-1 block truncate text-xs">{o.albums.title}</span>
                <span className="block text-xs text-mute">{nice(o.week, { day: "numeric", month: "short" })}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
