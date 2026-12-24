import { tasteThemes } from "./themes";

type L = { album_id: string; rating: number | string | null; score?: number | string | null; review: string; tags?: string[]; title: string };
export type Match = { pct: number; shared: number; split: { title: string; mine: number; theirs: number } | null; agree: string | null };

const latest = (ls: L[]) => {
  const m = new Map<string, L>();
  for (const l of ls) if (l.rating != null && !m.has(l.album_id)) m.set(l.album_id, l);
  return m;
};
const pts = (l: L) => Number(l.score ?? l.rating);

/**
 * How closely two people's taste lines up: scores on records they've both rated, and what they
 * both go for. Needs two records in common, or it isn't telling you anything.
 */
export function tasteMatch(mine: L[], theirs: L[]): Match | null {
  const a = latest(mine);
  const b = latest(theirs);
  const both = [...a.keys()].filter((id) => b.has(id));
  if (both.length < 2) return null;
  const gaps = both.map((id) => ({ title: a.get(id)!.title, mine: pts(a.get(id)!), theirs: pts(b.get(id)!) })).sort((x, y) => Math.abs(y.mine - y.theirs) - Math.abs(x.mine - x.theirs));
  // Two stars apart counts as no match at all. A couple of middling records are mixed in, so two in common can't give 100%.
  const closeness = gaps.reduce((s, g) => s + 1 - Math.min(1, Math.abs(g.mine - g.theirs) / 2), 0);
  const records = (closeness + 1.2) / (gaps.length + 2);
  const ta = tasteThemes([...a.values()]);
  const tb = tasteThemes([...b.values()]);
  let dot = 0, na = 0, nb = 0;
  for (const v of ta.values()) na += v * v;
  for (const v of tb.values()) nb += v * v;
  for (const [k, v] of ta) dot += v * (tb.get(k) ?? 0);
  const themes = na && nb ? Math.max(0, dot / Math.sqrt(na * nb)) : null;
  const pct = Math.round(100 * (themes == null ? records : records * 0.75 + themes * 0.25));
  const wide = gaps[0];
  const close = [...gaps].reverse().find((g) => g.mine >= 4 && g.theirs >= 4 && Math.abs(g.mine - g.theirs) <= 0.5);
  return { pct, shared: gaps.length, split: Math.abs(wide.mine - wide.theirs) >= 0.75 ? wide : null, agree: close?.title ?? null };
}
