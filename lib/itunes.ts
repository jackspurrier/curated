import type { Album, Artist } from "./types";

type ITunesItem = {
  wrapperType?: string;
  collectionType?: string;
  artistType?: string;
  collectionId: number;
  collectionName: string;
  artistId?: number;
  artistName: string;
  artworkUrl100?: string;
  trackCount?: number;
  releaseDate?: string;
  primaryGenreName?: string;
  collectionExplicitness?: string;
};

const API = "https://itunes.apple.com";

// Cover versions, karaoke and tribute albums crowd out the real thing.
const JUNK =
  /karaoke|tribute|made famous|in the style of|originally performed|lullaby|rockabye|8-?bit|piano (versions|renditions)|string quartet (performs|tribute)|vitamin string|workout|cover versions|as made popular|sing-?along|backing tracks/i;

// Edition labels that make the same record look like several.
const EDITION =
  /\s*[([](?:[^)\]]*?\b(?:deluxe|remaster(?:ed)?|expanded|edition|anniversary|bonus|explicit|clean|version|reissue|special|collector'?s|super|legacy|mono|stereo|live at|instrumental)\b[^)\]]*)[)\]]/gi;

export function baseTitle(title: string) {
  return title.replace(EDITION, "").replace(/\s{2,}/g, " ").trim();
}

function art(url?: string, size = 600) {
  return url ? url.replace(/\/\d+x\d+bb\./, `/${size}x${size}bb.`) : null;
}

/** Turn an iTunes collection into a Curated album. Returns null for singles and junk. */
export function normalize(c: ITunesItem, { allowSingle = false } = {}): Album | null {
  const raw = c.collectionName || "";
  const isSingle = / - Single$/i.test(raw) || (c.trackCount != null && c.trackCount < 3);
  if (isSingle && !allowSingle) return null;
  if (JUNK.test(raw) || JUNK.test(c.artistName)) return null;
  const isEP = isSingle || / - EP$/i.test(raw) || (c.trackCount != null && c.trackCount <= 6);
  const title = raw.replace(/ - (EP|Single)$/i, "").trim();
  return {
    id: String(c.collectionId),
    title,
    artist: c.artistName,
    artist_id: c.artistId ? String(c.artistId) : null,
    year: c.releaseDate ? new Date(c.releaseDate).getUTCFullYear() : null,
    artwork_url: art(c.artworkUrl100),
    track_count: c.trackCount ?? null,
    kind: isEP ? "EP" : "LP",
    genre: c.primaryGenreName ?? null,
  };
}

/**
 * Several releases of one record (deluxe, remaster, clean) become one entry:
 * the plainest title wins, then the earliest year.
 */
export function dedupe(albums: Album[]) {
  const groups = new Map<string, Album>();
  const order: string[] = [];
  for (const a of albums) {
    const key = `${a.artist_id ?? a.artist}|${baseTitle(a.title)}`.toLowerCase();
    const prev = groups.get(key);
    if (!prev) {
      groups.set(key, a);
      order.push(key);
      continue;
    }
    const better =
      a.title.length < prev.title.length ||
      (a.title.length === prev.title.length && (a.year ?? 9999) < (prev.year ?? 9999));
    if (better) groups.set(key, { ...a, track_count: Math.max(a.track_count ?? 0, prev.track_count ?? 0) || a.track_count });
  }
  return order.map((k) => groups.get(k)!);
}

export const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** How well an album matches what was typed. Higher is better. */
function score(a: Album, q: string, rank: number) {
  const t = clean(baseTitle(a.title));
  const ar = clean(a.artist);
  const words = q.split(" ").filter(Boolean);
  let s = 0;
  if (t === q) s += 100;
  else if (t.startsWith(q)) s += 60;
  else if (t.includes(q)) s += 35;
  if (ar === q) s += 80;
  else if (ar.startsWith(q)) s += 40;
  // "ok computer radiohead" or "radiohead in rainbows": every word lands in title or artist.
  const hay = `${t} ${ar}`;
  if (words.length > 1 && words.every((w) => hay.includes(w))) s += 70;
  if (words.length > 1 && words.some((w) => ar.includes(w)) && words.some((w) => t.includes(w))) s += 20;
  if (a.kind === "LP") s += 6;
  if (/various artists/i.test(a.artist)) s -= 40;
  if (/\b(live|greatest hits|best of|essentials|collection|anthology)\b/i.test(a.title)) s -= 12;
  // iTunes returns more popular records first: keep that as a tie-breaker.
  return s - rank * 0.8;
}

/** One key per record, ignoring case, "The", punctuation and edition labels. Used to spot duplicates. */
export function normKey(artist: string, title: string) {
  const squash = (x: string) => clean(x).replace(/ /g, "");
  return `${squash(artist)}|${squash(baseTitle(title).replace(/ - (EP|Single)$/i, ""))}`;
}

/** The Apple artist id for an exact name match, so added records land on the right artist page. */
export async function findArtistId(name: string, country = "GB"): Promise<string | null> {
  try {
    const res = await fetch(
      `${API}/search?media=music&entity=musicArtist&attribute=artistTerm&limit=5&country=${country}&term=${encodeURIComponent(name)}`,
      { next: { revalidate: 86400 }, signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { results: ITunesItem[] };
    const hit = json.results.find((r) => clean(r.artistName) === clean(name));
    return hit?.artistId ? String(hit.artistId) : null;
  } catch {
    return null;
  }
}

export type SearchResult = { artists: Artist[]; albums: Album[] };

export async function search(term: string, country = "GB"): Promise<SearchResult> {
  const q = clean(term);
  const enc = encodeURIComponent(term);
  const [albumRes, artistRes] = await Promise.all([
    fetch(`${API}/search?media=music&entity=album&limit=100&country=${country}&term=${enc}`, { next: { revalidate: 3600 } }),
    fetch(`${API}/search?media=music&entity=musicArtist&attribute=artistTerm&limit=6&country=${country}&term=${enc}`, {
      next: { revalidate: 3600 },
    }),
  ]);
  if (!albumRes.ok) throw new Error(`Apple search ${albumRes.status}`);
  const albumJson = (await albumRes.json()) as { results: ITunesItem[] };
  const artistJson = artistRes.ok ? ((await artistRes.json()) as { results: ITunesItem[] }) : { results: [] };

  const raw = albumJson.results.map((c) => normalize(c)).filter(Boolean) as Album[];
  const ranked = dedupe(raw)
    .map((a, i) => ({ a, s: score(a, q, i) }))
    .sort((x, y) => y.s - x.s)
    .map((x) => x.a);

  // Artists: from the artist search, given a cover from their albums where we have one.
  const coverFor = new Map<string, string>();
  const countFor = new Map<string, number>();
  for (const a of raw) {
    if (!a.artist_id) continue;
    countFor.set(a.artist_id, (countFor.get(a.artist_id) ?? 0) + 1);
    if (!coverFor.has(a.artist_id) && a.artwork_url) coverFor.set(a.artist_id, a.artwork_url);
  }
  const artists: Artist[] = artistJson.results
    .filter((r) => r.artistId && !JUNK.test(r.artistName))
    .map((r) => ({
      id: String(r.artistId),
      name: r.artistName,
      genre: r.primaryGenreName ?? null,
      image: coverFor.get(String(r.artistId)) ?? null,
    }))
    // Show an artist only if they plausibly match what was typed.
    .filter((r) => {
      const n = clean(r.name);
      if (n === q || n.startsWith(q) || q.startsWith(n) || q.split(" ").every((w) => n.includes(w))) return true;
      // "blue joni" should still find Joni Mitchell: a typed word matches a word of their name,
      // and they have records in the results.
      const nameWords = n.split(" ");
      return q.split(" ").some((w) => w.length >= 3 && nameWords.includes(w)) && (countFor.get(r.id) ?? 0) >= 1;
    })
    .slice(0, 5);

  return { artists, albums: ranked.slice(0, 50) };
}

export async function lookupAlbum(id: string, country = "GB"): Promise<Album | null> {
  if (!/^\d+$/.test(id)) return null;
  const res = await fetch(`${API}/lookup?id=${id}&country=${country}`, { next: { revalidate: 86400 } });
  if (!res.ok) return null;
  const json = (await res.json()) as { results: ITunesItem[] };
  const c = json.results.find((r) => r.wrapperType === "collection");
  if (!c) return null;
  // Anything opened directly still gets a page, even a single or a tribute.
  return normalize(c, { allowSingle: true }) ?? {
    id: String(c.collectionId),
    title: c.collectionName.replace(/ - (EP|Single)$/i, ""),
    artist: c.artistName,
    artist_id: c.artistId ? String(c.artistId) : null,
    year: c.releaseDate ? new Date(c.releaseDate).getUTCFullYear() : null,
    artwork_url: art(c.artworkUrl100),
    track_count: c.trackCount ?? null,
    kind: (c.trackCount ?? 0) > 6 ? "LP" : "EP",
    genre: c.primaryGenreName ?? null,
  };
}

/** An artist and their discography, newest first, LPs and EPs. */
export async function lookupArtist(id: string, country = "GB"): Promise<{ artist: Artist; albums: Album[] } | null> {
  if (!/^\d+$/.test(id)) return null;
  const res = await fetch(`${API}/lookup?id=${id}&entity=album&limit=200&country=${country}`, { next: { revalidate: 21600 } });
  if (!res.ok) return null;
  const json = (await res.json()) as { results: ITunesItem[] };
  const head = json.results.find((r) => r.wrapperType === "artist");
  if (!head) return null;
  const albums = dedupe(
    json.results
      .filter((r) => r.wrapperType === "collection" && String(r.artistId) === id)
      .map((c) => normalize(c))
      .filter(Boolean) as Album[]
  ).sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  return {
    artist: { id, name: head.artistName, genre: head.primaryGenreName ?? null, image: albums.find((a) => a.kind === "LP")?.artwork_url ?? albums[0]?.artwork_url ?? null },
    albums,
  };
}
