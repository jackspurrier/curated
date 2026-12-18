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

/** Find the album's own Spotify page, if keys are set. Falls back to a search link. */
export async function findSpotifyUrl(a: Pick<Album, "title" | "artist">): Promise<string> {
  try {
    const t = await token();
    if (!t) return spotifySearchUrl(a);
    const q = `album:${a.title} artist:${a.artist}`;
    const res = await fetch(
      `https://api.spotify.com/v1/search?type=album&limit=1&q=${encodeURIComponent(q)}`,
      { headers: { Authorization: `Bearer ${t}` }, next: { revalidate: 86400 } }
    );
    if (!res.ok) return spotifySearchUrl(a);
    const json = (await res.json()) as { albums?: { items?: { external_urls?: { spotify?: string } }[] } };
    return json.albums?.items?.[0]?.external_urls?.spotify ?? spotifySearchUrl(a);
  } catch {
    return spotifySearchUrl(a);
  }
}
