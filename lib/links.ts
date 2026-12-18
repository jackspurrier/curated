import type { Album } from "./types";

/** A Spotify search link: always works, needs no keys. */
export function spotifySearchUrl(a: Pick<Album, "title" | "artist">) {
  return `https://open.spotify.com/search/${encodeURIComponent(`${a.artist} ${a.title}`)}/albums`;
}
