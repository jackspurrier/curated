import { baseTitle, clean } from "./itunes";

/** Liner notes for one album, from its Wikipedia article (text is CC BY-SA 4.0: always shown with credit and a link). */
export type Notes = {
  found: boolean;
  title: string | null;
  url: string | null;
  summary: string | null;
  sections: { heading: string; text: string }[];
  facts: { label: string; values: string[] }[];
  producers: string[];
};

export const NO_NOTES: Notes = { found: false, title: null, url: null, summary: null, sections: [], facts: [], producers: [] };

const API = "https://en.wikipedia.org/w/api.php";
const HEADERS = { "User-Agent": "curated/1.0 (https://github.com/jackspurrier/curated)", Accept: "application/json" };

async function call(params: Record<string, string>) {
  const q = new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params });
  const res = await fetch(`${API}?${q}`, { headers: HEADERS, cache: "no-store", signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error(`Wikipedia ${res.status}`);
  return res.json();
}

/** Whole sentences, up to about `max` characters. */
export function shorten(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf('." '), cut.lastIndexOf("? "));
  return end > max * 0.4 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(" ")) + "…";
}

/** The parts of an article worth reading while the record plays, in the order we'd like them. */
const WANTED: [RegExp, string][] = [
  [/^(background|conception|origins?|history)/i, "the story"],
  [/^(recording|production|writing|development)/i, "in the studio"],
  [/^(composition|music|themes?|lyrics|content|style)/i, "the sound"],
  [/(artwork|cover|packaging|title)/i, "the sleeve"],
  [/(legacy|influence|cultur|impact|aftermath)/i, "what it left behind"],
];

export function pickSections(extract: string) {
  const parts = extract.split(/^==\s*([^=].*?)\s*==\s*$/m);
  const out: { heading: string; text: string }[] = [];
  for (const [re, heading] of WANTED) {
    for (let i = 1; i < parts.length; i += 2) {
      if (!re.test(parts[i])) continue;
      const body = (parts[i + 1] ?? "").replace(/^===+.*===+\s*$/gm, "");
      const para = body.split("\n").map((p) => p.trim()).find((p) => p.length > 80);
      if (para) {
        out.push({ heading, text: shorten(para, 420) });
        break;
      }
    }
  }
  return out;
}

/** One infobox field as a list of plain names. */
export function infobox(wikitext: string, field: string): string[] {
  const m = wikitext.match(new RegExp(`\\n\\s*\\|\\s*${field}\\s*=([\\s\\S]*?)(?=\\n\\s*\\|\\s*[a-z_0-9 ]+=|\\n\\}\\})`, "i"));
  if (!m) return [];
  const plain = m[1]
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[\s\S]*?<\/ref>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\{\{\s*(flatlist|plainlist|hlist|ubl|unbulleted list|nowrap|small|start date|film date|csv|flat list)\s*\|?/gi, "")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/[{}]/g, "")
    .replace(/'{2,}/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\([^)]*\)/g, "");
  const seen = new Set<string>();
  return plain
    .split(/[\n|*,•·]+/)
    .map((x) => x.replace(/^[\s:;]+|[\s:;]+$/g, "").trim())
    .filter((x) => x.length > 1 && x.length < 60 && !/=|^(and|class|style|indent)$/i.test(x) && !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()))
    .slice(0, 6);
}

type Page = { pageid: number; title: string; description?: string; index?: number };

/** The right article or nothing: the title must match and its description must name the artist. */
export function choosePage(pages: Page[], title: string, artist: string): Page | null {
  const want = clean(baseTitle(title));
  const who = clean(artist.split(/,|&| feat\.? | x /i)[0]);
  const ok = [...pages]
    .sort((a, b) => (a.index ?? 99) - (b.index ?? 99))
    .filter((p) => {
      const d = clean(p.description ?? "");
      const isRecord = /\b(album|ep|mixtape|soundtrack|extended play)\b/.test(d);
      const byThem = who.length > 1 && (` ${d} `.includes(` ${who} `) || ` ${clean(p.title)} `.includes(` ${who} album `));
      return clean(p.title.replace(/\s*\([^)]*\)\s*$/, "")) === want && isRecord && byThem;
    });
  return ok[0] ?? null;
}

export async function fetchNotes(title: string, artist: string): Promise<Notes> {
  const bare = baseTitle(title);
  const found = await call({
    generator: "search",
    gsrsearch: `${bare} ${artist} album`,
    gsrlimit: "8",
    prop: "description",
  });
  const page = choosePage((found.query?.pages ?? []) as Page[], bare, artist);
  if (!page) return NO_NOTES;

  const full = await call({
    pageids: String(page.pageid),
    prop: "extracts|revisions|info",
    inprop: "url",
    explaintext: "1",
    exsectionformat: "wiki",
    rvprop: "content",
    rvslots: "main",
    rvsection: "0",
  });
  const p = full.query?.pages?.[0];
  if (!p?.extract) return NO_NOTES;
  const lead = p.extract.split(/^==/m)[0];
  const wikitext: string = p.revisions?.[0]?.slots?.main?.content ?? "";
  const producers = infobox(wikitext, "producer");
  const facts = [
    { label: "produced by", values: producers },
    { label: "recorded at", values: infobox(wikitext, "studio") },
    { label: "label", values: infobox(wikitext, "label") },
    { label: "genre", values: infobox(wikitext, "genre") },
    { label: "before this", values: infobox(wikitext, "prev_title").slice(0, 1) },
    { label: "after this", values: infobox(wikitext, "next_title").slice(0, 1) },
  ].filter((f) => f.values.length);
  return {
    found: true,
    title: p.title,
    url: typeof p.fullurl === "string" && p.fullurl.startsWith("https://en.wikipedia.org/") ? p.fullurl : `https://en.wikipedia.org/?curid=${page.pageid}`,
    summary: shorten(lead, 520),
    sections: pickSections(p.extract),
    facts,
    producers,
  };
}
