import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { lookupArtist } from "@/lib/itunes";
import type { Album } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { ArtistImage } from "@/components/ArtistImage";
import { BackButton } from "@/components/BackButton";

export const dynamic = "force-dynamic";

type Stat = { n: number; sum: number; rated: number; mine: number | null; minelogged: boolean };

export default async function ArtistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getMe();
  const [found, { data: added }] = await Promise.all([
    lookupArtist(id),
    // Records curators added, or found on MusicBrainz, that belong to this artist.
    supabase.from("albums").select("*").eq("artist_id", id).neq("source", "itunes"),
  ]);
  if (!found || !profile) notFound();
  const artist = found.artist;
  const albums = [...found.albums, ...((added ?? []) as Album[])].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));

  // Friends' activity on this artist's records.
  const ids = albums.map((a) => a.id);
  const { data } = ids.length
    ? await supabase.from("logs").select("album_id, user_id, rating, score").in("album_id", ids)
    : { data: [] as { album_id: string; user_id: string; rating: number | null; score: number | null }[] };
  const stats = new Map<string, Stat>();
  const listeners = new Set<string>();
  for (const l of data ?? []) {
    const s = stats.get(l.album_id) ?? { n: 0, sum: 0, rated: 0, mine: null, minelogged: false };
    s.n++;
    listeners.add(l.user_id);
    if (l.rating != null) {
      s.sum += Number(l.score ?? l.rating);
      s.rated++;
    }
    if (l.user_id === profile.id) {
      s.minelogged = true;
      if (l.rating != null) s.mine = Number(l.rating);
    }
    stats.set(l.album_id, s);
  }

  const lps = albums.filter((a) => a.kind === "LP");
  const eps = albums.filter((a) => a.kind === "EP");
  const extras = albums.filter((a) => a.kind !== "LP" && a.kind !== "EP");
  const loggedCount = [...stats.values()].filter((s) => s.minelogged).length;
  const groupFavourite = [...stats.entries()]
    .filter(([, s]) => s.rated > 0)
    .sort((a, b) => b[1].sum / b[1].rated - a[1].sum / a[1].rated || b[1].n - a[1].n)[0];
  const fav = groupFavourite ? albums.find((a) => a.id === groupFavourite[0]) : null;

  return (
    <main>
      <section className="relative overflow-hidden">
        {artist.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artist.image} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-3xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-ink/20 via-ink/60 to-ink" />
        <div className="safe-top relative px-5 pb-6">
          <BackButton />
          <div className="mt-4 flex flex-col items-center text-center">
            <ArtistImage artist={artist} size={136} />
            <h1 className="mt-4 font-display text-[40px] leading-[1.05]">{artist.name}</h1>
            <p className="mt-1 text-sm text-mute">
              {[artist.genre, `${lps.length} ${lps.length === 1 ? "album" : "albums"}`, eps.length ? `${eps.length} EPs` : null].filter(Boolean).join(" · ")}
            </p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-panel/80 px-4 py-3 backdrop-blur">
              <p className="font-display text-3xl leading-none">
                {loggedCount}
                <span className="text-lg text-mute">/{albums.length}</span>
              </p>
              <p className="mt-1 text-xs text-mute">you&apos;ve rated</p>
            </div>
            <div className="rounded-2xl bg-panel/80 px-4 py-3 backdrop-blur">
              <p className="font-display text-3xl leading-none">{listeners.size}</p>
              <p className="mt-1 text-xs text-mute">{listeners.size === 1 ? "curator has" : "curators have"} rated them</p>
            </div>
          </div>
          {fav && groupFavourite && (
            <Link href={`/album/${fav.id}`} className="mt-2 flex items-center gap-3 rounded-2xl bg-panel/80 p-2 pr-4 backdrop-blur">
              <Cover album={fav} className="w-12 shrink-0" rounded="rounded" thumb />
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-mute">Curators&apos; favourite</span>
                <span className="block truncate font-semibold">{fav.title}</span>
              </span>
              <span className="font-display text-2xl text-gold">{(groupFavourite[1].sum / groupFavourite[1].rated).toFixed(1)}</span>
            </Link>
          )}
        </div>
      </section>

      <Discography title="Albums" albums={lps} stats={stats} />
      <Discography title="EPs" albums={eps} stats={stats} />
      <Discography title="Mixtapes, live & unreleased" albums={extras} stats={stats} />
      {albums.length === 0 && <p className="px-5 py-10 text-center text-mute">No albums or EPs found for this artist.</p>}
    </main>
  );
}

function Discography({ title, albums, stats }: { title: string; albums: Album[]; stats: Map<string, Stat> }) {
  if (!albums.length) return null;
  return (
    <section className="mt-6">
      <h2 className="px-5 text-sm font-semibold text-mute">
        {title} <span className="font-normal">· newest first</span>
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 px-5 sm:grid-cols-3">
        {albums.map((a) => {
          const s = stats.get(a.id);
          return (
            <Link key={a.id} href={`/album/${a.id}`} className="block transition active:scale-[.97]">
              <div className="relative">
                <Cover album={a} className="shadow-lg" thumb />
                {s?.minelogged && (
                  <span className="absolute right-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-ink">
                    {s.mine ? `★ ${s.mine}` : "✓"}
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-2 text-[15px] font-semibold leading-snug">{a.title}</p>
              <p className="text-sm text-mute">
                {a.year ?? ""}
                {s?.rated ? <span className="text-gold"> · ★ {(s.sum / s.rated).toFixed(1)}</span> : null}
                {s?.n ? ` · ${s.n} ${s.n === 1 ? "rating" : "ratings"}` : ""}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
