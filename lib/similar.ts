import type { SupabaseClient } from "@supabase/supabase-js";
import { clean, search } from "./itunes";
import type { Album } from "./types";

const UA = { "User-Agent": "curated/1.0 (https://github.com/jackspurrier/curated)", Accept: "application/json" };
const get = async (url: string) => {
  const res = await fetch(url, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`${new URL(url).hostname} ${res.status}`);
  return res.json();
};

export const artistKey = (name: string) => clean(name).slice(0, 120);

/** An artist's MusicBrainz id, by way of Wikidata (public domain). */
async function mbid(name: string): Promise<string | null> {
  const wd = "https://www.wikidata.org/w/api.php?format=json&";
  const found = await get(`${wd}action=wbsearchentities&language=en&limit=7&search=${encodeURIComponent(name)}`);
  const ids = ((found.search ?? []) as { id: string; label?: string; match?: { text?: string } }[])
    .filter((x) => clean(x.label ?? "") === clean(name) || clean(x.match?.text ?? "") === clean(name))
    .map((x) => x.id);
  if (!ids.length) return null;
  const full = await get(`${wd}action=wbgetentities&props=claims&ids=${ids.join("|")}`);
  for (const id of ids) {
    const v = full.entities?.[id]?.claims?.P434?.[0]?.mainsnak?.datavalue?.value;
    if (typeof v === "string") return v;
  }
  return null;
}

/** Artists that people who play this one also play (ListenBrainz listening data, public domain). */
export async function similarArtists(name: string): Promise<string[]> {
  const id = await mbid(name);
  if (!id) return [];
  const algo = "session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_True_skip_30";
  const json = await get(`https://labs.api.listenbrainz.org/similar-artists/json?artist_mbids=${id}&algorithm=${algo}`);
  const rows = (Array.isArray(json) ? json.flat() : []) as { name?: string; score?: number; artist_mbid?: string }[];
  return rows
    .filter((r) => r.name && r.artist_mbid !== id && clean(r.name) !== clean(name) && !/various artists|^\[/i.test(r.name))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .map((r) => r.name!)
    .slice(0, 8);
}

/** Look up similar artists and a well-known album by each, and keep the result. */
export async function fetchAndSaveSimilar(supabase: SupabaseClient, artist: string) {
  const names = await similarArtists(artist);
  const albums: Album[] = [];
  for (const n of names.slice(0, 5)) {
    const hit = (await search(n).catch(() => null))?.albums.find((a) => clean(a.artist) === clean(n) && a.kind === "LP");
    if (hit) albums.push(hit);
  }
  await supabase.from("similar_artists").upsert({ artist_key: artistKey(artist), artist, albums, fetched_at: new Date().toISOString() });
}
