import type { Album } from "./types";
import { spotifySearchUrl } from "./links";

export { spotifySearchUrl };

let cached: { token: string; expires: number } | null = null;

async function token(): Promise<string | null> {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (cached && cached.expires > Date.now() + 60_000) return cached.token;
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: json.access_token, expires: Date.now() + json.expires_in * 1000 };
  return cached.token;
}

/** Spotify's own search, used only when Spotify keys are set in Vercel. */
async function viaSpotify(a: Pick<Album, "title" | "artist">): Promise<string | null> {
  const t = await token();
  if (!t) return null;
  const q = `album:${a.title} artist:${a.artist}`;
  const res = await fetch(`https://api.spotify.com/v1/search?type=album&limit=1&q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${t}` },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { albums?: { items?: { external_urls?: { spotify?: string } }[] } };
  return json.albums?.items?.[0]?.external_urls?.spotify ?? null;
}

/** Odesli (song.link) matches the Apple Music album to its Spotify page. Free, no keys. */
async function viaOdesli(appleId: string): Promise<string | null> {
  const res = await fetch(
    `https://api.song.link/v1-alpha.1/links?platform=itunes&type=album&id=${encodeURIComponent(appleId)}&userCountry=GB`,
    { signal: AbortSignal.timeout(4000) }
  );
  if (!res.ok) return null;
  const json = (await res.json()) as { linksByPlatform?: { spotify?: { url?: string } } };
  return json.linksByPlatform?.spotify?.url ?? null;
}

/** The album's own Spotify page, or null if it can't be found (the page then falls back to a search). */
export async function findSpotifyUrl(a: Pick<Album, "id" | "title" | "artist">): Promise<string | null> {
  try {
    return (await viaSpotify(a)) ?? (await viaOdesli(a.id));
  } catch {
    return null;
  }
}
