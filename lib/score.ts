/**
 * Two-decimal scores from half-star ratings plus "which is better?" picks.
 *
 * Your stars are the anchor. Each pick pulls the winner up and the loser down, more if it's a
 * surprise and less if it's what the scores already said (a Bradley-Terry model, like chess
 * ratings, with the stars as the starting point). Same picks in, same scores out, whatever the order.
 */
export type Duel = { winner: string; loser: string };

const PULL = 6; // how sharply a gap in score predicts the pick
const HOLD = 1 / (0.15 * 0.15); // how firmly the stars hold their ground
const REACH = 0.24; // the most a score can move from its stars

export function solveScores(ratings: Map<string, number>, duels: Duel[]): Map<string, number> {
  const ids = [...ratings.keys()].sort();
  const at = new Map(ratings);
  const faced = new Map<string, { other: string; won: boolean }[]>();
  for (const d of duels) {
    if (!ratings.has(d.winner) || !ratings.has(d.loser)) continue;
    faced.set(d.winner, [...(faced.get(d.winner) ?? []), { other: d.loser, won: true }]);
    faced.set(d.loser, [...(faced.get(d.loser) ?? []), { other: d.winner, won: false }]);
  }
  const active = ids.filter((id) => faced.has(id));
  for (let sweep = 0; sweep < 80; sweep++) {
    let moved = 0;
    for (const id of active) {
      const x = at.get(id)!;
      let slope = -(x - ratings.get(id)!) * HOLD;
      let curve = HOLD;
      for (const f of faced.get(id)!) {
        const p = 1 / (1 + Math.exp(-PULL * (x - at.get(f.other)!))); // chance this one wins
        slope += PULL * ((f.won ? 1 : 0) - p);
        curve += PULL * PULL * p * (1 - p);
      }
      const step = slope / curve;
      at.set(id, x + step);
      moved = Math.max(moved, Math.abs(step));
    }
    if (moved < 1e-5) break;
  }
  // Fit each star band into its quarter-star of room, keeping the order. Five is the ceiling, so its best stays at 5.00.
  const out = new Map<string, number>();
  for (const band of new Set(ratings.values())) {
    const inBand = ids.filter((id) => ratings.get(id) === band);
    const top = band === 5 ? Math.max(5, ...inBand.map((id) => at.get(id)!)) : band;
    const far = Math.max(...inBand.map((id) => Math.abs(at.get(id)! - top)));
    const fit = far > REACH ? REACH / far : 1;
    for (const id of inBand) out.set(id, Math.round((band + (at.get(id)! - top) * fit) * 100) / 100);
  }
  return out;
}

const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** The most telling record to put against this one: halfway through whatever's still undecided. */
export function nextOpponent(target: string, ratings: Map<string, number>, scores: Map<string, number>, duels: Duel[], skip: Set<string>): string | null {
  const r = ratings.get(target);
  if (r == null) return null;
  const met = new Set(duels.map((d) => key(d.winner, d.loser)));
  let floor = -Infinity;
  let ceiling = Infinity;
  for (const d of duels) {
    if (d.winner === target && ratings.get(d.loser) === r) floor = Math.max(floor, scores.get(d.loser) ?? -Infinity);
    if (d.loser === target && ratings.get(d.winner) === r) ceiling = Math.min(ceiling, scores.get(d.winner) ?? Infinity);
  }
  const open = [...ratings.keys()]
    .filter((id) => id !== target && ratings.get(id) === r && !met.has(key(id, target)) && !skip.has(key(id, target)))
    .filter((id) => scores.get(id)! >= floor && scores.get(id)! <= ceiling)
    .sort((a, b) => scores.get(b)! - scores.get(a)! || (a < b ? -1 : 1));
  return open.length ? open[Math.floor(open.length / 2)] : null;
}

/** For the shelf game: two records on the same stars that haven't met, least-tested and closest first. */
export function nextPair(ratings: Map<string, number>, scores: Map<string, number>, duels: Duel[], skip: Set<string>): [string, string] | null {
  const met = new Set(duels.map((d) => key(d.winner, d.loser)));
  const n = new Map<string, number>();
  for (const d of duels) for (const id of [d.winner, d.loser]) n.set(id, (n.get(id) ?? 0) + 1);
  const ids = [...ratings.keys()].sort();
  let best: [string, string] | null = null;
  let cost = Infinity;
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const [a, b] = [ids[i], ids[j]];
      if (ratings.get(a) !== ratings.get(b) || met.has(key(a, b)) || skip.has(key(a, b))) continue;
      const c = (n.get(a) ?? 0) + (n.get(b) ?? 0) + Math.abs(scores.get(a)! - scores.get(b)!) * 12;
      if (c < cost) [best, cost] = [[a, b], c];
    }
  return best;
}

export const pairKey = key;

/** A score to two decimals, falling back to the stars. */
export const points = (l: { rating: number | string | null; score?: number | string | null }): number | null => {
  const v = l.score ?? l.rating;
  return v == null ? null : Number(v);
};
