import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { ensureAlbum } from "@/app/actions";
import type { Album, FeedLog } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { LogCard } from "@/components/LogCard";
import { Stars } from "@/components/Stars";
import { Avatar } from "@/components/Avatar";
import { spotifySearchUrl } from "@/lib/links";
import { AlbumActions } from "./AlbumActions";
import Link from "next/link";
import { BackButton } from "@/components/BackButton";
import { FlagDuplicate } from "@/components/FlagDuplicate";
import { LinerNotes } from "@/components/LinerNotes";
import { label as themeLabel, themesOf } from "@/lib/themes";
import { OnVinyl } from "@/components/OnVinyl";
import { savedNotes } from "@/lib/notes";

export const dynamic = "force-dynamic";

export default async function AlbumPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ rate?: string }> }) {
  const { id } = await params;
  const { rate } = await searchParams;
  const { supabase, profile } = await getMe();
  const [albumRow, { data: logsData }, { data: queue }, notes] = await Promise.all([
    ensureAlbum(id),
    supabase
      .from("logs")
      .select("*, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)")
      .eq("album_id", id)
      .order("created_at", { ascending: false }),
    supabase.from("listen_list").select("user_id, kind, profiles!listen_list_user_id_fkey(display_name, hue, username, og, resident, vip)").eq("album_id", id),
    savedNotes(supabase, id),
  ]);
  const album = albumRow as Album | null;
  if (!album || !profile) notFound();
  const logs = (logsData ?? []) as FeedLog[];

  // Other records on curated by the same producers.
  let related: { id: string; title: string; artist: string; artwork_url: string | null; producer: string }[] = [];
  if (notes?.producers.length) {
    const { data } = await supabase.from("album_notes").select("producers, albums(id, title, artist, artwork_url)").overlaps("producers", notes.producers).neq("album_id", id).limit(4);
    related = ((data ?? []) as unknown as { producers: string[]; albums: Album }[]).map((r) => ({
      id: r.albums.id,
      title: r.albums.title,
      artist: r.albums.artist,
      artwork_url: r.albums.artwork_url,
      producer: r.producers.find((p) => notes.producers.includes(p))!,
    }));
  }
  const savedAll = (queue ?? []) as unknown as { user_id: string; kind: "listen" | "vinyl" | "live" | "own"; profiles: { display_name: string; hue: number; username: string } }[];
  const queued = savedAll.filter((q) => q.kind === "listen");
  // What got people: one voice each, from their taps and reviews.
  const saidBy = new Map<string, Set<string>>();
  for (const l of logs) for (const id of themesOf(l).keys()) saidBy.set(id, (saidBy.get(id) ?? new Set()).add(l.user_id));
  const got = [...saidBy].map(([t, who]) => [t, who.size] as const).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const owners = savedAll.filter((q) => q.kind === "own");
  const wantVinyl = savedAll.filter((q) => q.kind === "vinyl" && q.user_id !== profile.id).length;
  const wantLive = savedAll.filter((q) => q.kind === "live" && q.user_id !== profile.id).length;

  // Each friend's latest rating counts once.
  const latest = new Map<string, number>();
  for (const l of logs) if (l.rating != null && !latest.has(l.user_id)) latest.set(l.user_id, Number(l.rating));
  const ratings = [...latest.values()];
  const fine = new Map<string, number>();
  for (const l of logs) if (l.rating != null && !fine.has(l.user_id)) fine.set(l.user_id, Number(l.score ?? l.rating));
  const avg = ratings.length ? [...fine.values()].reduce((a, b) => a + b, 0) / ratings.length : null;
  const buckets = Array.from({ length: 10 }, (_, i) => ratings.filter((r) => r === (i + 1) / 2).length);
  const peak = Math.max(1, ...buckets);
  const loves = new Set(logs.filter((l) => l.loved).map((l) => l.user_id)).size;

  const myLog = logs.find((l) => l.user_id === profile.id) ?? null;
  const spotify = album.spotify_url || spotifySearchUrl(album);
  const others = queued.filter((q) => q.user_id !== profile.id);

  return (
    <main>
      <section className="relative overflow-hidden">
        {album.artwork_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={album.artwork_url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-3xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-ink/30 via-ink/60 to-ink" />
        <div className="safe-top relative px-5 pb-6">
          <BackButton />
          <div className="mx-auto mt-2 w-[64%] max-w-[300px]">
            <Cover album={album} rounded="rounded-xl" className="shadow-[0_24px_48px_-20px_rgba(0,0,0,.35)]" />
          </div>
          <h1 className="mt-6 text-center font-display text-[38px] leading-[1.05]">{album.title}</h1>
          {album.artist_id ? (
            <Link href={`/artist/${album.artist_id}`} className="mx-auto mt-1 flex w-fit items-center gap-1 text-lg text-paper/85">
              {album.artist}
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>
          ) : (
            <p className="mt-1 text-center text-lg text-paper/80">{album.artist}</p>
          )}
          <p className="mt-1 text-center text-sm text-mute">
            {[album.kind, album.year, album.track_count ? `${album.track_count} tracks` : null, album.genre, album.source === "curator" ? "added by a curator" : album.source === "musicbrainz" ? "from MusicBrainz" : null]
              .filter(Boolean)
              .join(" · ")}
          </p>

          <AlbumActions album={album} myLog={myLog} wantVinyl={wantVinyl} wantLive={wantLive} spotifyUrl={spotify} meId={profile.id} autoRate={rate === "1"} />
        </div>
      </section>

      <section className="mx-5 rounded-3xl bg-panel p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-mute">Curators&apos; rating</p>
            {avg ? (
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-5xl leading-none text-gold">{avg.toFixed(2)}</span>
                <span className="text-sm text-mute">
                  from {ratings.length} {ratings.length === 1 ? "curator" : "curators"}
                </span>
              </p>
            ) : (
              <p className="mt-1 text-paper/80">No ratings yet. Be the first.</p>
            )}
          </div>
          {loves > 0 && <p className="pb-1 text-sm text-coral">♥ {loves}</p>}
        </div>
        {avg && (
          <div className="mt-4 flex h-14 items-end gap-1" aria-label="Rating spread">
            {buckets.map((n, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-sm bg-gold/80" style={{ height: `${n ? Math.max(8, (n / peak) * 44) : 3}px`, opacity: n ? 1 : 0.2 }} />
              </div>
            ))}
          </div>
        )}
        {avg && (
          <div className="mt-1 flex justify-between text-[11px] text-mute">
            <span>½</span>
            <Stars value={5} size={10} />
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section className="mx-5 mt-3 flex items-center gap-3 rounded-2xl bg-panel px-4 py-3">
          <div className="flex -space-x-2">
            {others.slice(0, 4).map((q) => (
              <span key={q.user_id} className="rounded-full ring-2 ring-panel">
                <Avatar name={q.profiles.display_name} hue={q.profiles.hue} size={26} />
              </span>
            ))}
          </div>
          <p className="text-sm text-paper/85">
            {others.length === 1 ? `${others[0].profiles.display_name} wants` : `${others.length} curators want`} to listen to this
          </p>
        </section>
      )}

      {got.length > 0 && (
        <section className="mx-5 mt-3 rounded-3xl bg-panel p-5">
          <h2 className="font-display text-[22px]">what got people</h2>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {got.map(([t, n]) => (
              <Link key={t} href={`/theme/${t}`} className="flex h-10 items-center gap-1.5 rounded-full border border-line px-3.5 text-[15px]">
                {themeLabel(t)} {n > 1 && <span className="text-sm tabular-nums text-mute">{n}</span>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <LinerNotes key={album.id} albumId={album.id} initial={notes} related={related} />

      <OnVinyl album={album} owners={owners.map((o) => ({ ...o.profiles, me: o.user_id === profile.id }))} />

      <section className="mt-6">
        <h2 className="mb-3 px-5 text-sm font-semibold text-mute">{logs.length ? "What curators said" : "No one's rated this yet"}</h2>
        {logs.map((l) => (
          <LogCard key={l.id} log={l} meId={profile.id} />
        ))}
      </section>
      {!/^\d+$/.test(album.id) && <FlagDuplicate albumId={album.id} />}
    </main>
  );
}
