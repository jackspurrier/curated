/**
 * What people respond to in a record, read from their reviews with a fixed word list.
 * No AI and nothing leaves the app: it counts words, and ignores ones that are being denied ("not much bass").
 */
const WORDS: Record<string, string[]> = {
  "the drums": ["drum", "drums", "drumming", "percussion", "breakbeat", "breakbeats", "breaks", "snare", "hi hats"],
  "the bass": ["bass", "bassline", "basslines", "sub", "low end"],
  "the lyrics": ["lyrics", "lyricism", "lyrical", "bars", "wordplay", "storytelling", "songwriting", "penmanship", "verses"],
  "the voice": ["voice", "vocal", "vocals", "singing", "sings", "harmonies", "falsetto", "singer"],
  "the production": ["production", "produced", "producer", "beats", "beat", "samples", "sampling", "sample", "mixing"],
  "the guitars": ["guitar", "guitars", "riff", "riffs", "solo", "solos"],
  "the keys": ["piano", "keys", "synth", "synths", "organ", "rhodes"],
  "the horns": ["horn", "horns", "sax", "saxophone", "trumpet", "brass"],
  "the strings": ["strings", "orchestral", "orchestra", "cinematic", "lush"],
  "late nights": ["late night", "late nights", "midnight", "after hours", "3am", "2am", "night drive"],
  "the dancefloor": ["dance", "dancing", "dancefloor", "club", "rave", "groove", "grooves", "groovy", "bouncy"],
  "mellow moods": ["mellow", "chill", "chilled", "calm", "gentle", "soothing", "relaxing", "dreamy", "laid back", "ambient"],
  "raw energy": ["energy", "energetic", "raw", "loud", "intense", "heavy", "aggressive", "gritty", "punchy"],
  "heart on sleeve": ["emotional", "heartbreak", "heartbreaking", "tears", "vulnerable", "honest", "soulful", "tender", "melancholy"],
  "summer in it": ["summer", "sunshine", "sunny", "beach", "barbecue", "bbq"],
  "a bit of history": ["nostalgia", "nostalgic", "childhood", "grew up", "timeless", "classic"],
  "something new": ["experimental", "weird", "strange", "original", "inventive", "genre bending", "innovative", "unique"],
};
const DENY = new Set(["not", "no", "never", "isnt", "arent", "wasnt", "dont", "doesnt", "didnt", "lacks", "lacking", "without", "less", "hardly"]);

export function themesIn(text: string): Set<string> {
  const found = new Set<string>();
  for (const part of text.toLowerCase().replace(/['’]/g, "").split(/[.!?;:\n]+|, | but /)) {
    const words = part.replace(/[^a-z0-9]+/g, " ").trim().split(" ");
    for (const [theme, list] of Object.entries(WORDS))
      for (const phrase of list) {
        const p = phrase.split(" ");
        for (let i = 0; i + p.length <= words.length; i++)
          if (p.every((w, k) => words[i + k] === w) && !words.slice(Math.max(0, i - 3), i).some((w) => DENY.has(w))) found.add(theme);
      }
  }
  return found;
}

/** How much someone warms to each theme: praised in records they rate, held against ones they don't. */
export function tasteThemes(reviews: { review: string; rating: number | null }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of reviews) if (r.review && r.rating != null) for (const t of themesIn(r.review)) m.set(t, (m.get(t) ?? 0) + (r.rating - 3));
  return m;
}
