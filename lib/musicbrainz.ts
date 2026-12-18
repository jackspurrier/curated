import type { Album } from "./types";

// MusicBrainz asks every app to identify itself.
const HEADERS = { "User-Agent": "curated/1.0 (https://github.com/jackspurrier/curated)", Accept: "application/json" };
const API = "https://musicbrainz.org/ws/2";

export type ReleaseGroup = {
  id: string;
  title: string;
  "primary-type"?: string;
  "secondary-types"?: string[];
  "first-release-date"?: string;
  "artist-credit"?: { name: string; joinphrase?: string }[];
};

export function toAlbum(g: ReleaseGroup): Album | null {
  const type = g["primary-type"];
  if (type && !["Album", "EP"].includes(type)) return null;
  const secondary = g["secondary-types"] ?? [];
  const artist = (g["artist-credit"] ?? []).map((c) => c.name + (c.joinphrase ?? "")).join("").trim();
  if (!artist) return null;
  const year = g["first-release-date"] ? Number(g["first-release-date"].slice(0, 4)) || null : null;
  return {
    id: `mb_${g.id}`,
    title: g.title,
    artist,
    artist_id: null,
    year,
    artwork_url: `https://coverartarchive.org/release-group/${g.id}/front-500`,
    track_count: null,
    kind: secondary.includes("Mixtape/Street") ? "Mixtape" : secondary.includes("Live") ? "Live" : type === "EP" ? "EP" : "LP",
    genre: null,
    source: "musicbrainz",
    source_url: `https://musicbrainz.org/release-group/${g.id}`,
  } as Album;
}

export function rareSearchUrl(term: string) {
  // Plain words search title and artist together; the type filter keeps it to albums and EPs.
  const words = term.replace(/[+\-&|!(){}\[\]^"~*?:\\/]/g, " ").trim();
  const q = encodeURIComponent(`(${words}) AND (primarytype:album OR primarytype:ep)`);
  return `${API}/release-group?query=${q}&limit=20&fmt=json`;
}

export function parseRare(json: { "release-groups"?: (ReleaseGroup & { score?: number })[] }) {
  return (json["release-groups"] ?? [])
    .filter((g) => (g.score ?? 100) >= 60)
    .map(toAlbum)
    .filter(Boolean) as Album[];
}

/**
 * Albums and EPs from MusicBrainz: the place to find vinyl, older pressings and small labels.
 * Run this in the browser: MusicBrainz turns away busy shared servers (like Vercel's) but serves people directly.
 */
export async function searchRareFromBrowser(term: string): Promise<Album[]> {
  const res = await fetch(rareSearchUrl(term), { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
  return parseRare(await res.json());
}

/** Server-side attempt; often refused from cloud servers, so callers treat failure as "no results". */
export async function searchRare(term: string): Promise<Album[]> {
  const res = await fetch(rareSearchUrl(term), { headers: HEADERS, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`MusicBrainz ${res.status}`);
  return parseRare(await res.json());
}

export async function lookupRare(mbid: string): Promise<Album | null> {
  if (!/^[0-9a-f-]{36}$/.test(mbid)) return null;
  const res = await fetch(`${API}/release-group/${mbid}?inc=artist-credits&fmt=json`, { headers: HEADERS, next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const album = toAlbum((await res.json()) as ReleaseGroup);
  if (!album) return null;
  // Not every record has a cover on file.
  try {
    const art = await fetch(album.artwork_url!, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(4000) });
    if (!art.ok) album.artwork_url = null;
  } catch {
    album.artwork_url = null;
  }
  return album;
}
