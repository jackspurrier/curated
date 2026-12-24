import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchNotes, NO_NOTES, type Notes } from "./wikipedia";

const RETRY_EMPTY = 14 * 864e5; // new records often get an article within weeks

export async function savedNotes(supabase: SupabaseClient, albumId: string): Promise<Notes | null> {
  const { data } = await supabase.from("album_notes").select("*").eq("album_id", albumId).maybeSingle();
  if (!data) return null;
  if (!data.found && Date.now() - +new Date(data.fetched_at) > RETRY_EMPTY) return null;
  return { ...NO_NOTES, ...data, facts: Array.isArray(data.facts) ? data.facts : [] } as Notes;
}

/** Look an album up and keep the result (including "nothing found"), so it's only ever fetched once. */
export async function fetchAndSaveNotes(supabase: SupabaseClient, album: { id: string; title: string; artist: string }): Promise<Notes> {
  const notes = await fetchNotes(album.title, album.artist);
  await supabase.from("album_notes").upsert({ album_id: album.id, ...notes, fetched_at: new Date().toISOString() });
  return notes;
}
