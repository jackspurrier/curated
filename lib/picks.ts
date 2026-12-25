import type { Album } from "./types";
import { label, tasteThemes, themesOf } from "./themes";

export type Row = {
  user_id: string;
  album_id: string;
  rating: number | null;
  score: number | null;
  review: string;
  tags?: string[];
  /** Kept off the cypher: it can shape a pick, but a pick mustn't say who rated it. */
  quiet?: boolean;
  created_at: string;
  name: string;
  album: Album;
};
export type Pick = { album: Album; reason: string; score: number };

export type Signals = {
  selectors: Set<string>;
  producers: Map<string, string[]>;
  /** Everything already rated, queued or on the shelf. */
  skip: Set<string>;
  /** Picks waved away: gone, and that genre counts for a little less. */
  passed: Set<string>;
  owned: Album[];
  wantLive: Album[];
  /** Artists seen live, with how the night was rated. */
  gigs: { artist: string; rating: number | null }[];
  /** Records backed in a clash. */
  backed: Set<string>;
  /** Records by artists that fans of a loved artist also play. */
  similar: { artist: string; albums: Album[] }[];
  today: string;
};

const k = (s: string) => s.trim().toLowerCase();

/**
 * Records to put someone on to, each with a plain reason. Fixed rules, no AI: the same ratings
 * always give the same picks. Several weaker reasons for one record add up.
 */
export function picksFor(me: string, rows: Row[], s: Signals): Pick[] {
  const mine = new Map(rows.filter((r) => r.user_id === me).map((r) => [r.album_id, r]));
  const loved = [...mine.values()].filter((r) => (r.rating ?? 0) >= 4).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  // How much you're into each artist: ratings, records bought, nights out, clash votes.
  const artist = new Map<string, number>();
  const add = (name: string, n: number) => artist.set(k(name), (artist.get(k(name)) ?? 0) + n);
  for (const r of mine.values()) if (r.rating != null) add(r.album.artist, (r.score ?? r.rating) - 3.25 + (s.backed.has(r.album_id) ? 0.4 : 0));
  for (const a of s.owned) add(a.artist, 0.6);
  for (const a of s.wantLive) add(a.artist, 0.5);
  const seen = new Set<string>();
  for (const g of s.gigs) {
    add(g.artist, g.rating == null ? 0.5 : (g.rating - 2.5) * 0.6);
    if ((g.rating ?? 0) >= 4) seen.add(k(g.artist));
  }

  const producerOf = new Map<string, string>();
  for (const l of loved) for (const p of s.producers.get(l.album_id) ?? []) if (!producerOf.has(k(p))) producerOf.set(k(p), l.album.title);

  const genre = new Map<string, number>();
  for (const l of loved) if (l.album.genre) genre.set(l.album.genre, (genre.get(l.album.genre) ?? 0) + 1);
  for (const r of rows) if (s.passed.has(r.album_id) && r.album.genre && r.user_id !== me) genre.set(r.album.genre, (genre.get(r.album.genre) ?? 0) - 0.5);

  // Who to trust: people who had a record before you and turned out to be right, and people who rate like you.
  const tips = new Map<string, { hit: number; miss: number; last: string }>();
  const match = new Map<string, { sum: number; n: number }>();
  for (const r of rows) {
    const m = mine.get(r.album_id);
    if (r.user_id === me || !m || m.rating == null || r.rating == null) continue;
    const c = match.get(r.user_id) ?? { sum: 0, n: 0 };
    c.sum += 1 - Math.min(2, Math.abs((m.score ?? m.rating) - (r.score ?? r.rating)));
    c.n++;
    match.set(r.user_id, c);
    if (r.created_at < m.created_at && r.rating >= 4) {
      const t = tips.get(r.user_id) ?? { hit: 0, miss: 0, last: "" };
      if (m.rating >= 4 && !r.quiet) (t.hit++, (t.last = r.album.title));
      else if (m.rating <= 3) t.miss++;
      tips.set(r.user_id, t);
    }
  }
  const trust = (u: string) => {
    const t = tips.get(u);
    const c = match.get(u);
    return (t ? (t.hit - t.miss) / (t.hit + t.miss + 1) : 0) * 1.5 + (c ? c.sum / (c.n + 2) : 0) * 1.5;
  };
  const taste = tasteThemes([...mine.values()]);
  // For each theme, the record of yours that shows it best: "cinematic, like Wish You Were Here".
  const example = new Map<string, string>();
  for (const l of loved) for (const id of themesOf(l).keys()) if (!example.has(id)) example.set(id, l.album.title);

  const best = new Map<string, { album: Album; reasons: [string, number][] }>();
  const offer = (album: Album, reason: string, n: number) => {
    const cur = best.get(album.id) ?? { album, reasons: [] };
    const same = cur.reasons.find((x) => x[0] === reason);
    if (!same) cur.reasons.push([reason, n]);
    best.set(album.id, cur);
  };
  const out = (id: string) => mine.has(id) || s.skip.has(id) || s.passed.has(id);

  for (const r of rows) {
    if (r.user_id === me || out(r.album_id) || (r.rating ?? 0) < 4) continue;
    const lift = (r.score ?? r.rating ?? 4) - 4; // how much they loved it, 0 to 1
    const who = r.name.split(" ")[0];
    const shared = (s.producers.get(r.album_id) ?? []).find((p) => producerOf.has(k(p)));
    if (shared) offer(r.album, `${shared} produced this and ${producerOf.get(k(shared))}`, 5 + lift);
    const into = artist.get(k(r.album.artist)) ?? 0;
    if (seen.has(k(r.album.artist))) offer(r.album, `you rated ${r.album.artist} live`, 5.5 + lift);
    else if (into > 0.5) offer(r.album, `more ${r.album.artist}, who you rate`, 4 + Math.min(into, 2) + lift);
    if (r.quiet) {
      const th = [...themesOf(r).keys()].find((x) => (taste.get(x) ?? 0) > 0);
      if (th) offer(r.album, `${label(th)}${example.has(th) ? `, like ${example.get(th)}` : ""}`, 3 + lift);
      if (r.album.genre && (genre.get(r.album.genre) ?? 0) > 0) offer(r.album, `you go in on ${r.album.genre}`, 1.8 + lift);
      continue;
    }
    const t = tips.get(r.user_id);
    const believe = trust(r.user_id);
    if (t && t.hit > t.miss) offer(r.album, `${who} was right about ${t.last}, and rates this ${(r.score ?? r.rating)!.toFixed(2)}`, 3 + believe + lift);
    else if ((match.get(r.user_id)?.n ?? 0) >= 2 && believe > 0.5) offer(r.album, `${who} rates like you, and gave this ${(r.score ?? r.rating)!.toFixed(2)}`, 3 + believe + lift);
    else if (s.selectors.has(r.user_id)) offer(r.album, `your selector ${who} gave it ${(r.score ?? r.rating)!.toFixed(2)}`, 3 + believe + lift);
    const theme = [...themesOf(r).keys()].filter((x) => (taste.get(x) ?? 0) > 0).sort((a, b) => taste.get(b)! - taste.get(a)!)[0];
    if (theme) offer(r.album, `${label(theme)}, says ${who}${example.has(theme) ? `, like ${example.get(theme)}` : ""}`, 3 + (r.tags?.includes(theme) ? 0.5 : 0) + Math.min(taste.get(theme)!, 4) * 0.35 + lift);
    const g = r.album.genre ? genre.get(r.album.genre) ?? 0 : 0;
    if (g > 0) offer(r.album, `you go in on ${r.album.genre}; ${who} gave this ${(r.score ?? r.rating)!.toFixed(2)}`, 1.5 + Math.min(g, 4) * 0.35 + lift);
    if ((r.rating ?? 0) >= 4.5) offer(r.album, `something different: ${who} gave it ${(r.score ?? r.rating)!.toFixed(2)}`, 0.8 + lift + Math.max(0, believe) * 0.3);
  }
  // Beyond the crew: records nobody here has rated yet, one per similar artist.
  const known = new Set(rows.map((r) => r.album_id));
  for (const x of s.similar)
    x.albums.slice(0, 6).forEach((a, i) => {
      if (!known.has(a.id) && !out(a.id)) offer(a, `people who play ${x.artist} also play ${a.artist}`, 3.6 + Math.min(artist.get(k(x.artist)) ?? 0, 2) * 0.5 - i * 0.35);
    });

  const ranked = [...best.values()]
    .map(({ album, reasons }) => {
      const r = reasons.sort((a, b) => b[1] - a[1]);
      // The strongest reason leads; the rest count for less each time.
      return { album, reason: r[0][0], score: r.reduce((sum, x, i) => sum + x[1] / Math.pow(3, i), 0) };
    })
    .sort((a, b) => b.score - a.score || a.album.id.localeCompare(b.album.id));
  // Mix it up: no more than two in a row's worth of one artist or one similar-artist reason.
  const list: Pick[] = [];
  const used = new Map<string, number>();
  for (const p of ranked) {
    const tag = p.reason.startsWith("people who play") ? "beyond:" + p.reason.split(" also ")[0] : k(p.album.artist);
    if ((used.get(tag) ?? 0) >= 2) continue;
    used.set(tag, (used.get(tag) ?? 0) + 1);
    list.push(p);
    if (list.length === 12) break;
  }
  const lead = Math.min(5, list.length);
  if (lead > 1) list.unshift(...list.splice(Math.floor(Date.parse(s.today) / 864e5) % lead, 1));
  return list;
}

type Tally = { album: Album; people: Map<string, string>; stars: number; sum: number; rated: number; heat: number; reactions: number; latest: string };

/** Everything the home page's record rows need, counted once. */
export function tallies(rows: (Row & { buzz: number })[], now: number) {
  const t = new Map<string, Tally>();
  for (const r of rows) {
    const a = t.get(r.album_id) ?? { album: r.album, people: new Map(), stars: 0, sum: 0, rated: 0, heat: 0, reactions: 0, latest: r.created_at };
    // Fades by half every ten days, so the row keeps moving.
    a.heat += (3 + r.buzz) * Math.pow(0.5, (now - Date.parse(r.created_at)) / (10 * 864e5));
    a.reactions += r.buzz;
    a.people.set(r.user_id, r.name);
    if (r.rating != null) {
      a.stars += r.rating;
      a.sum += r.score ?? r.rating;
      a.rated++;
    }
    if (r.created_at > a.latest) a.latest = r.created_at;
    t.set(r.album_id, a);
  }
  const all = [...t.values()];
  const avg = (a: Tally) => (a.rated ? a.sum / a.rated : 0);
  const stars = (a: Tally) => (a.rated ? a.stars / a.rated : 0);
  return {
    avg,
    /** Earned: two or more curators, or a review people reacted to, and well liked. */
    wheelUps: all.filter((a) => (a.people.size >= 2 || a.reactions >= 3) && stars(a) >= 3.5).sort((a, b) => b.heat - a.heat).slice(0, 15),
    topShelf: all.filter((a) => stars(a) >= 4.5).sort((a, b) => avg(b) - avg(a) || b.people.size - a.people.size || b.latest.localeCompare(a.latest)).slice(0, 30),
    recent: all.sort((a, b) => b.latest.localeCompare(a.latest)),
  };
}
