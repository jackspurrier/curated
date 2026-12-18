import type { Album } from "./types";

/**
 * Fallback when we have no direct album link: a Spotify search for "artist album".
 * (No "/albums" suffix: the Spotify app reads that as the search term itself.)
 */
export function spotifySearchUrl(a: Pick<Album, "title" | "artist">) {
  return `https://open.spotify.com/search/${encodeURIComponent(`${a.artist} ${a.title}`)}`;
}
