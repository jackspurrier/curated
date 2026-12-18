/** What we can read from a pasted link: enough to pre-fill "add an album". */
export type LinkPreview = {
  title: string;
  artist: string;
  artwork_url: string | null;
  year: number | null;
  source: string;
  source_url: string;
};

const UA = "Mozilla/5.0 (compatible; curated/1.0; +https://github.com/jackspurrier/curated)";

function sourceOf(host: string) {
  if (host.includes("soundcloud")) return "soundcloud";
  if (host.includes("bandcamp")) return "bandcamp";
  if (host.includes("youtube") || host.includes("youtu.be")) return "youtube";
  if (host.includes("discogs")) return "discogs";
  if (host.includes("spotify")) return "spotify";
  if (host.includes("apple")) return "apple";
  return "web";
}

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

function meta(html: string, prop: string) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i");
  const m = html.match(re);
  return m ? decode(m[1] ?? m[2] ?? "") : "";
}

/** Split "Title by Artist", "Title, by Artist" or "Artist – Title" into parts. */
function split(raw: string, source: string, author: string) {
  let t = raw.replace(/\s*\|.*$/, "").trim();
  if (source === "bandcamp" || / by /i.test(t)) {
    const m = t.match(/^(.*?),?\s+by\s+(.+)$/i);
    if (m) return { title: m[1].trim(), artist: m[2].trim() };
  }
  const dash = t.match(/^(.+?)\s+[–—-]\s+(.+)$/);
  if (dash && (source === "discogs" || source === "youtube" || !author)) {
    // Discogs and most video titles are "Artist – Title"
    return { artist: dash[1].replace(/\*$/, "").trim(), title: dash[2].replace(/\s*\((full album|official.*?)\)\s*$/i, "").trim() };
  }
  t = t.replace(/\s*\((full album|official.*?)\)\s*$/i, "");
  return { title: t, artist: author };
}

export async function previewLink(input: string): Promise<LinkPreview | null> {
  let url: URL;
  try {
    url = new URL(input.trim());
    if (!/^https?:$/.test(url.protocol)) return null;
  } catch {
    return null;
  }
  const source = sourceOf(url.hostname);
  const base = { source, source_url: url.toString(), year: null as number | null };

  // oEmbed gives clean answers for SoundCloud and YouTube.
  const oembed =
    source === "soundcloud"
      ? `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url.toString())}`
      : source === "youtube"
        ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url.toString())}`
        : null;
  if (oembed) {
    try {
      const res = await fetch(oembed, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const j = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
        const parts = split(j.title ?? "", source, (j.author_name ?? "").replace(/ - Topic$/, ""));
        let art = j.thumbnail_url ?? null;
        if (art && source === "soundcloud") art = art.replace(/-(t\d+x\d+|large|crop)\./, "-t500x500.");
        if (art && source === "youtube") art = art.replace(/\/(hq|mq|sd)?default\.jpg$/, "/hqdefault.jpg");
        if (parts.title) return { ...base, ...parts, artwork_url: art };
      }
    } catch {
      /* fall through to the page itself */
    }
  }

  try {
    const res = await fetch(url.toString(), { headers: { "User-Agent": UA, Accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 400_000);
    const ogTitle = meta(html, "og:title") || decode(html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "");
    const site = meta(html, "og:site_name");
    const author = meta(html, "music:musician_description") || (source === "bandcamp" ? site : "");
    const parts = split(ogTitle, source, author);
    const yearMatch = (meta(html, "music:release_date") || meta(html, "og:description")).match(/\b(19[5-9]\d|20[0-3]\d)\b/);
    if (!parts.title) return null;
    return { ...base, ...parts, artwork_url: meta(html, "og:image") || null, year: yearMatch ? Number(yearMatch[1]) : null };
  } catch {
    return null;
  }
}
