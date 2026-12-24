import type { Album } from "./types";

export type Question = {
  q: string;
  options: string[];
  answer: number;
  why: string;
  album_id: string;
  /** A close-up of a sleeve, with where to look. */
  img?: string;
  at?: [number, number];
};

type Source = {
  albums: Album[];
  notes: { album_id: string; facts: { label: string; values: string[] }[] }[];
  /** Who gave what full marks: album id to names, for albums exactly one curator gave a five. */
  fives: { album_id: string; name: string }[];
  members: string[];
};

/** The same week and the same records always make the same quiz. */
function dice(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function makeQuiz(week: string, src: Source): Question[] {
  const roll = dice(week);
  const mix = <T,>(xs: T[]) => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(roll() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const uniq = (xs: string[]) => [...new Map(xs.map((x) => [x.toLowerCase(), x])).values()];
  const ask = (q: Omit<Question, "options" | "answer">, right: string, wrong: string[]): Question | null => {
    const others = mix(uniq(wrong).filter((w) => w.toLowerCase() !== right.toLowerCase())).slice(0, 3);
    if (others.length < 2) return null;
    const options = mix([right, ...others]);
    return { ...q, options, answer: options.indexOf(right) };
  };
  const byId = new Map(src.albums.map((a) => [a.id, a]));
  const albums = mix(src.albums);
  const name = (a: Album) => `${a.title} by ${a.artist}`;
  const used = new Set<string>();
  const out: Question[] = [];
  const take = (made: (Question | null)[], n: number) => {
    for (const q of made) {
      if (!n) break;
      if (!q || used.has(q.album_id)) continue;
      used.add(q.album_id);
      out.push(q);
      n--;
    }
  };
  const fact = (label: string) =>
    mix(src.notes.filter((n) => byId.has(n.album_id)))
      .map((n) => ({ a: byId.get(n.album_id)!, values: n.facts.find((f) => f.label === label)?.values ?? [] }))
      .filter((x) => x.values.length);

  // The sleeve, close up.
  take(
    albums.filter((a) => a.artwork_url).map((a) =>
      ask({ q: "Whose sleeve is this?", why: `It's ${name(a)}.`, album_id: a.id, img: a.artwork_url!, at: [Math.round(20 + roll() * 60), Math.round(20 + roll() * 60)] }, name(a), albums.filter((x) => x.id !== a.id).map(name))
    ),
    2
  );
  // Who was behind the desk.
  const made = fact("produced by");
  take(
    made.map(({ a, values }) => {
      const p = values.find((v) => !a.artist.toLowerCase().includes(v.toLowerCase()));
      return p
        ? ask({ q: `Who had a hand in producing ${name(a)}?`, why: `${p} did${values.length > 1 ? `, among others` : ""}.`, album_id: a.id }, p, made.filter((x) => x.a.id !== a.id).flatMap((x) => x.values).filter((v) => !values.some((y) => y.toLowerCase() === v.toLowerCase())))
        : null;
    }),
    2
  );
  // Which came first.
  const dated = albums.filter((a) => a.year && !used.has(a.id));
  const lineup: Album[] = [];
  for (const a of dated) if (lineup.length < 4 && !lineup.some((x) => x.year === a.year)) lineup.push(a);
  if (lineup.length >= 3) {
    const first = [...lineup].sort((x, y) => x.year! - y.year!)[0];
    take([ask({ q: "Which of these came out first?", why: `${first.title} is from ${first.year}.`, album_id: first.id }, name(first), lineup.filter((x) => x.id !== first.id).map(name))], 1);
  }
  // Which label.
  const labels = fact("label");
  take(labels.map(({ a, values }) => ask({ q: `Which label put out ${name(a)}?`, why: `${values[0]}.`, album_id: a.id }, values[0], labels.filter((x) => x.a.id !== a.id).flatMap((x) => x.values).filter((v) => !values.some((y) => y.toLowerCase() === v.toLowerCase())))), 1);
  // Know your crew.
  take(
    mix(src.fives).filter((f) => byId.has(f.album_id)).map((f) => ask({ q: `Who gave ${name(byId.get(f.album_id)!)} the full five?`, why: `${f.name} did.`, album_id: f.album_id }, f.name, src.members)),
    1
  );
  // What came next.
  const next = fact("after this");
  take(next.map(({ a, values }) => ask({ q: `What did ${a.artist} follow ${a.title} with?`, why: `${values[0]}.`, album_id: a.id }, values[0], [...next.filter((x) => x.a.id !== a.id).map((x) => x.values[0]), ...fact("before this").filter((x) => x.a.id !== a.id).map((x) => x.values[0])])), 1);
  return mix(out);
}
