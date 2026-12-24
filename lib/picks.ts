import type { Album } from "./types";

export type Row = { user_id: string; album_id: string; rating: number | null; created_at: string; name: string; album: Album };
export type Pick = { album: Album; reason: string; score: number };

/**
 * Records to put someone on to, each with a plain reason. Uses only what the group has rated:
 * shared producers, artists they love, selectors, taste matches, then genre.
 */
export function picksFor(me: string, rows: Row[], selectors: Set<string>, producers: Map<string, string[]>, skip: Set<string>, today: string): Pick[] {
  const mine = new Map(rows.filter((r) => r.user_id === me).map((r) => [r.album_id, r]));
  const loved = [...mine.values()].filter((r) => (r.rating ?? 0) >= 4);
  const lovedArtists = new Set(loved.map((r) => r.album.artist.toLowerCase()));
  const producerOf = new Map<string, string>();
  for (const l of loved) for (const p of producers.get(l.album_id) ?? []) if (!producerOf.has(p.toLowerCase())) producerOf.set(p.toLowerCase(), l.album.title);
  const genreCount = new Map<string, number>();
  for (const l of loved) if (l.album.genre) genreCount.set(l.album.genre, (genreCount.get(l.album.genre) ?? 0) + 1);

  // Taste match: at least two records in common, and close ratings on them.
  const gaps = new Map<string, number[]>();
  for (const r of rows) {
    const m = mine.get(r.album_id);
    if (r.user_id === me || !m || m.rating == null || r.rating == null) continue;
    gaps.set(r.user_id, [...(gaps.get(r.user_id) ?? []), Math.abs(m.rating - r.rating)]);
  }
  const twin = [...gaps.entries()]
    .filter(([, g]) => g.length >= 2)
    .map(([id, g]) => [id, g.reduce((a, b) => a + b, 0) / g.length] as const)
    .filter(([, avg]) => avg <= 0.75)
    .sort((a, b) => a[1] - b[1])[0]?.[0];

  const best = new Map<string, Pick>();
  const offer = (album: Album, reason: string, score: number) => {
    const cur = best.get(album.id);
    if (!cur || cur.score < score) best.set(album.id, { album, reason, score });
  };
  for (const r of rows) {
    if (r.user_id === me || mine.has(r.album_id) || skip.has(r.album_id) || (r.rating ?? 0) < 4) continue;
    const base = (r.rating ?? 0) - 4; // 0–1
    const shared = (producers.get(r.album_id) ?? []).find((p) => producerOf.has(p.toLowerCase()));
    if (shared) offer(r.album, `${shared} produced this and ${producerOf.get(shared.toLowerCase())}`, 9 + base);
    if (lovedArtists.has(r.album.artist.toLowerCase())) offer(r.album, `more ${r.album.artist}, who you rate`, 8 + base);
    if (r.user_id === twin) offer(r.album, `${r.name} has your taste, and gave it ${r.rating}`, 7 + base);
    if (selectors.has(r.user_id)) offer(r.album, `your selector ${r.name} gave it ${r.rating}`, 6 + base);
    const g = r.album.genre ? genreCount.get(r.album.genre) ?? 0 : 0;
    if (g > 0) offer(r.album, `you go in on ${r.album.genre}; ${r.name} gave this ${r.rating}`, 3 + Math.min(g, 4) * 0.4 + base);
    if ((r.rating ?? 0) >= 4.5) offer(r.album, `something different: ${r.name} gave it ${r.rating}`, 1 + base);
  }
  const list = [...best.values()].sort((a, b) => b.score - a.score || a.album.id.localeCompare(b.album.id)).slice(0, 10);
  // A different one leads each day, from the strongest few.
  const lead = Math.min(5, list.length);
  if (lead > 1) {
    const day = Math.floor(Date.parse(today) / 864e5) % lead;
    list.unshift(...list.splice(day, 1));
  }
  return list;
}

type Tally = { album: Album; people: Map<string, string>; sum: number; rated: number; heat: number; reactions: number; latest: string };

/** Everything the home page's record rows need, counted once. */
export function tallies(rows: (Row & { buzz: number })[], now: number) {
  const t = new Map<string, Tally>();
  for (const r of rows) {
    const a = t.get(r.album_id) ?? { album: r.album, people: new Map(), sum: 0, rated: 0, heat: 0, reactions: 0, latest: r.created_at };
    // Fades by half every ten days, so the row keeps moving.
    const fade = Math.pow(0.5, (now - Date.parse(r.created_at)) / (10 * 864e5));
    a.heat += (3 + r.buzz) * fade;
    a.reactions += r.buzz;
    a.people.set(r.user_id, r.name);
    if (r.rating != null) {
      a.sum += r.rating;
      a.rated++;
    }
    if (r.created_at > a.latest) a.latest = r.created_at;
    t.set(r.album_id, a);
  }
  const all = [...t.values()];
  const avg = (a: Tally) => (a.rated ? a.sum / a.rated : 0);
  return {
    avg,
    /** Earned: two or more curators, or a review people reacted to, and well liked. */
    wheelUps: all.filter((a) => (a.people.size >= 2 || a.reactions >= 3) && avg(a) >= 3.5).sort((a, b) => b.heat - a.heat).slice(0, 15),
    topShelf: all.filter((a) => avg(a) >= 4.5).sort((a, b) => avg(b) - avg(a) || b.people.size - a.people.size || b.latest.localeCompare(a.latest)).slice(0, 30),
    recent: all.sort((a, b) => b.latest.localeCompare(a.latest)),
  };
}
