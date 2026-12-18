import type { Album } from "./types";

type ITunesCollection = {
  wrapperType?: string;
  collectionType?: string;
  collectionId: number;
  collectionName: string;
  artistName: string;
  artworkUrl100?: string;
  trackCount?: number;
  releaseDate?: string;
  primaryGenreName?: string;
};

/** Turn an iTunes collection into a Curated album. Returns null for singles. */
export function normalize(c: ITunesCollection): Album | null {
  const raw = c.collectionName || "";
  if (/ - Single$/i.test(raw)) return null;
  const isEP = / - EP$/i.test(raw) || (c.trackCount != null && c.trackCount <= 6);
  if (!isEP && c.trackCount != null && c.trackCount < 3) return null;
  const title = raw.replace(/ - (EP|Single)$/i, "").trim();
  return {
    id: String(c.collectionId),
    title,
    artist: c.artistName,
    year: c.releaseDate ? new Date(c.releaseDate).getUTCFullYear() : null,
    artwork_url: c.artworkUrl100 ? c.artworkUrl100.replace(/\/\d+x\d+bb\./, "/600x600bb.") : null,
    track_count: c.trackCount ?? null,
    kind: isEP ? "EP" : "LP",
    genre: c.primaryGenreName ?? null,
  };
}

export async function searchAlbums(term: string, country = "GB"): Promise<Album[]> {
  const url = `https://itunes.apple.com/search?media=music&entity=album&limit=40&country=${country}&term=${encodeURIComponent(term)}`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return [];
  const json = (await res.json()) as { results: ITunesCollection[] };
  const seen = new Set<string>();
  const out: Album[] = [];
  for (const c of json.results) {
    const a = normalize(c);
    if (!a) continue;
    // Collapse clean/explicit and deluxe duplicates with the same name.
    const key = `${a.artist}|${a.title}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}

export async function lookupAlbum(id: string, country = "GB"): Promise<Album | null> {
  if (!/^\d+$/.test(id)) return null;
  const res = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${country}`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { results: ITunesCollection[] };
  const c = json.results.find((r) => r.wrapperType === "collection");
  if (!c) return null;
  // A single opened directly still gets a page, treated as an EP.
  return normalize(c) ?? normalize({ ...c, collectionName: c.collectionName.replace(/ - Single$/i, " - EP"), trackCount: Math.max(c.trackCount ?? 3, 3) });
}
