/**
 * What gets people about a record. Curators tap these when they rate; the word lists also spot them
 * in reviews and liner notes. No AI: it matches words, and ignores ones being denied ("not much bass").
 * Ids are stored with ratings, so labels can change but ids can't.
 */
export type Theme = { id: string; label: string; family: "sound" | "words" | "feeling" | "shape" | "moment"; words: string[] };

export const FAMILIES: { key: Theme["family"]; label: string }[] = [
  { key: "sound", label: "the sound" },
  { key: "words", label: "voice & words" },
  { key: "feeling", label: "the feeling" },
  { key: "shape", label: "the album" },
  { key: "moment", label: "the moment" },
];

const t = (family: Theme["family"], id: string, label: string, words: string): Theme => ({ family, id, label, words: words.split("|") });

export const THEMES: Theme[] = [
  t("sound", "drums", "drums & rhythm", "drum|drums|drummer|drumming|percussion|breakbeat|breakbeats|snare|hi hats|rhythm|rhythms|polyrhythms"),
  t("sound", "bass", "big bass", "bass|bassline|basslines|bass line|low end|sub bass|808|808s"),
  t("sound", "guitars", "guitars", "guitar|guitars|guitarist|riff|riffs|guitar solo|shredding|strumming"),
  t("sound", "keys", "piano & keys", "piano|pianist|keys|organ|rhodes|keyboard|keyboards"),
  t("sound", "synths", "synths", "synth|synths|synthesizer|synthesizers|synthesisers|electronics|arpeggios"),
  t("sound", "horns", "sax & horns", "horn|horns|sax|saxophone|sax solo|trumpet|trombone|brass|flute|woodwind"),
  t("sound", "strings", "strings", "strings|violin|cello|orchestra|orchestral|string section|harp|fiddle"),
  t("sound", "beats", "beats & production", "production|produced|producer|producers|beats|the beat|beat switch|beat switches|sound design|mixing|instrumentals|sonics"),
  t("sound", "samples", "samples", "sample|samples|sampled|sampling|flips|interpolation"),
  t("sound", "acoustic", "stripped back", "acoustic|stripped back|unplugged|bare|lo fi|lofi|minimal|understated|simple"),
  t("words", "voice", "that voice", "voice|vocal|vocals|vocalist|singing|sings|singer|falsetto|vocal range"),
  t("words", "harmonies", "harmonies", "harmony|harmonies|choir|gospel choir|backing vocals|choral"),
  t("words", "lyrics", "sharp lyrics", "lyrics|lyric|lyricism|lyricist|lyrical|bars|wordplay|punchlines|penmanship|one liners"),
  t("words", "flow", "the flow", "flow|flows|delivery|cadence|rapping|spitting|mcing"),
  t("words", "stories", "storytelling", "story|stories|storytelling|storyteller|narrative|concept album|songwriting|songwriter|characters"),
  t("words", "message", "says something", "political|politics|protest|message|social commentary|powerful words|important album|speaks up"),
  t("feeling", "cinematic", "cinematic", "cinematic|epic|soundtrack|film score|sweeping|widescreen|grand|atmospheric|atmosphere|crescendo|soundscape|soundscapes"),
  t("feeling", "uplifting", "lifts you up", "uplifting|joy|joyful|joyous|happy|feel good|feelgood|euphoric|euphoria|optimistic|hopeful|life affirming|fun|smile|smiling"),
  t("feeling", "heartbreak", "hits the heart", "heartbreak|heartbreaking|heartbroken|sad|sadness|cry|crying|cried|tears|emotional|vulnerable|moving|devastating|melancholy|melancholic|breakup|grief|tender|raw emotion"),
  t("feeling", "soulful", "soulful", "soul|soulful|heartfelt|warm|warmth|spiritual|gospel"),
  t("feeling", "calm", "calming", "calm|calming|chill|chilled|chilled out|mellow|gentle|soothing|relaxing|relaxed|laid back|peaceful|serene|ambient|easy listening"),
  t("feeling", "dreamy", "dreamy", "dreamy|dreamlike|hazy|ethereal|hypnotic|trippy|psychedelic|floaty|lush|spacey|otherworldly"),
  t("feeling", "dark", "dark", "dark|darker|moody|haunting|haunted|eerie|brooding|menacing|sinister|bleak"),
  t("feeling", "raw", "raw energy", "raw|energy|energetic|loud|intense|heavy|aggressive|gritty|punchy|noisy|chaotic|chaos|angry|visceral|mosh|tweakin|tweaking"),
  t("feeling", "nostalgia", "takes me back", "nostalgia|nostalgic|memories|childhood|grew up|growing up|younger days|takes me back|took me back|reminds me|teenage|school days|when i was|being 18"),
  t("feeling", "sexy", "smooth", "sexy|sensual|smooth|sultry|seductive|silky|slow jams|romantic"),
  t("shape", "tunes", "big tunes", "banger|bangers|all bangers|big tunes|tune after tune|hits|catchy|hooks|hook|choruses|chorus|earworm|earworms|anthem|anthems|singalong|melody|melodies"),
  t("shape", "noskips", "no skips", "no skips|zero skips|front to back|start to finish|back to back|not a bad track|every track|every song|flawless|perfect album|no notes|cohesive"),
  t("shape", "replay", "on repeat", "on repeat|repeat|replay|most played|most listened|top listened|keep coming back|play it all the time|addictive|cant stop playing|cant stop listening|obsessed"),
  t("shape", "grower", "a grower", "grower|grew on me|growing on me|slow burn|slow burner|takes a few listens|few listens|patience"),
  t("shape", "different", "like nothing else", "experimental|weird|strange|original|originality|inventive|innovative|unique|genre bending|genre defying|ahead of its time|ahead of his time|ahead of her time|like nothing else|groundbreaking|creative"),
  t("shape", "timeless", "timeless", "timeless|classic|all time|all timer|masterpiece|stands the test|still holds up|holds up|required listening|essential|iconic|legendary|genius"),
  t("moment", "live", "great live", "live show|live shows|so good live|good live|great live|better live|incredible live|insanely incredible live|amazing live|unreal live|perform live|performed live|performs live|performing live|see live|seen live|saw live|see this live|see them live|see him live|see her live|saw them live|saw him live|saw her live|seen them live|heard live|hear this live|live set|in concert|gig|gigs|festival|glastonbury|live performance"),
  t("moment", "dancefloor", "dancefloor", "dance|dancing|danceable|dancefloor|dance floor|club|clubs|rave|raving|groove|grooves|groovy|funky|bouncy|party|parties"),
  t("moment", "latenight", "late nights", "late night|late nights|midnight|after hours|3am|2am|4am|night time|nighttime|night bus|after dark"),
  t("moment", "sunshine", "sunny days", "summer|summery|sunshine|sunny|beach|barbecue|bbq|holiday|sunset"),
  t("moment", "moving", "on the move", "driving|drive|road trip|in the car|car ride|on the train|commute|walking|on a walk|running|on a run|gym|workout|work out"),
  t("moment", "focus", "head down", "working along|work to|working to|while working|study|studying|focus|concentrate|concentrating|background|get lost"),
  t("moment", "home", "sunday at home", "sunday|sundays|cooking|kitchen|dinner|coffee|morning|mornings|cosy|cozy|rainy day|headphones"),
];

const BY_ID = new Map(THEMES.map((x) => [x.id, x]));
export const theme = (id: string) => BY_ID.get(id);
export const label = (id: string) => BY_ID.get(id)?.label ?? id;
export const MAX_TAGS = 5;
/** Only ones we know, no repeats, five at most. */
export const cleanTags = (ids: string[] | undefined) => [...new Set(ids ?? [])].filter((id) => BY_ID.has(id)).slice(0, MAX_TAGS);

const DENY = new Set(["not", "no", "never", "isnt", "arent", "wasnt", "dont", "doesnt", "didnt", "lacks", "lacking", "without", "less", "hardly", "wish", "needs"]);

export function themesIn(text: string): Set<string> {
  const found = new Set<string>();
  for (const part of text.toLowerCase().replace(/['’]/g, "").split(/[.!?;:\n]+|, | but /)) {
    const words = part.replace(/[^a-z0-9]+/g, " ").trim().split(" ");
    for (const th of THEMES) {
      if (found.has(th.id)) continue;
      for (const phrase of th.words) {
        const p = phrase.split(" ");
        for (let i = 0; i + p.length <= words.length; i++)
          if (p.every((w, k) => words[i + k] === w) && !words.slice(Math.max(0, i - 3), i).some((w) => DENY.has(w))) found.add(th.id);
      }
    }
  }
  return found;
}

type Said = { tags?: string[] | null; review: string };

/** Everything someone said got them: what they tapped, plus what their review mentions. */
export function themesOf(l: Said): Map<string, number> {
  const m = new Map<string, number>();
  for (const id of themesIn(l.review)) m.set(id, 0.6);
  for (const id of l.tags ?? []) if (BY_ID.has(id)) m.set(id, 1); // a tap is surer than a word
  return m;
}

/** How much someone warms to each theme: praised in records they rate, held against ones they don't. */
export function tasteThemes(logs: (Said & { rating: number | string | null })[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of logs) if (l.rating != null) for (const [id, w] of themesOf(l)) m.set(id, (m.get(id) ?? 0) + w * (Number(l.rating) - 3));
  return m;
}

/** What someone goes for: themes on at least two records they rated four stars or more, strongest first. */
export function goesFor(logs: (Said & { rating: number | string | null; album_id: string })[], max = 6): { id: string; n: number }[] {
  const latest = new Map<string, (typeof logs)[number]>();
  for (const l of logs) if (!latest.has(l.album_id)) latest.set(l.album_id, l);
  const taste = tasteThemes([...latest.values()]);
  const n = new Map<string, number>();
  for (const l of latest.values()) if (Number(l.rating) >= 4) for (const id of themesOf(l).keys()) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n]
    .filter(([id, c]) => c >= 2 && (taste.get(id) ?? 0) > 0)
    .sort((a, b) => taste.get(b[0])! - taste.get(a[0])! || (a[0] < b[0] ? -1 : 1))
    .slice(0, max)
    .map(([id, c]) => ({ id, n: c }));
}

/** A starting set to offer for a genre, so the first taps on show make sense for the record. */
const GENRE: [RegExp, string][] = [
  [/hip.?hop|rap|grime|drill|trap/i, "lyrics|flow|beats|samples|stories|bass|raw|noskips"],
  [/jazz|blues/i, "horns|keys|drums|soulful|calm|latenight|different|live"],
  [/electronic|dance|house|techno|garage|drum|dub/i, "dancefloor|bass|synths|beats|latenight|dreamy|uplifting|focus"],
  [/r&b|soul|funk|gospel|reggae|afro/i, "voice|soulful|harmonies|sexy|bass|dancefloor|sunshine|uplifting"],
  [/classical|soundtrack|ambient|new age|instrumental/i, "strings|cinematic|keys|calm|focus|dreamy|dark|timeless"],
  [/metal|punk|hard/i, "guitars|raw|drums|dark|live|message|noskips|different"],
  [/rock|alternative|indie/i, "guitars|tunes|voice|live|cinematic|stories|noskips|nostalgia"],
  [/country|folk|singer|americana|celtic|irish/i, "stories|acoustic|voice|guitars|harmonies|heartbreak|live|lyrics"],
  [/pop/i, "tunes|voice|dancefloor|uplifting|heartbreak|beats|lyrics|replay"],
];
const ANY = "tunes|voice|lyrics|beats|noskips|live|nostalgia|cinematic";
export const forGenre = (g: string | null | undefined) => (GENRE.find(([re]) => g && re.test(g))?.[1] ?? ANY).split("|");
