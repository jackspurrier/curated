import type { SupabaseClient } from "@supabase/supabase-js";
import type { Album } from "./types";
import { makeQuiz, type Question } from "./quiz";
import { monday, today } from "./week";

export type MiniAlbum = Pick<Album, "id" | "title" | "artist" | "artwork_url" | "year">;
export type Clash = { id: string; kind: "crew" | "curator"; album_a: string; album_b: string; created_by: string | null; ends_at: string; created_at: string; a: MiniAlbum; b: MiniAlbum; by: { display_name: string; username: string; hue: number } | null };
export const CLASH_SELECT =
  "*, a:albums!clashes_album_a_fkey(id, title, artist, artwork_url, year), b:albums!clashes_album_b_fkey(id, title, artist, artwork_url, year), by:profiles!clashes_created_by_fkey(display_name, username, hue)";

export type Weekly = { week: string; album_id: string; picked_by: string | null; albums: Album; profiles: { display_name: string; username: string; hue: number } | null };

/** This week's record and the crew clash, set up if the last ones have run out. */
export async function currentRounds(supabase: SupabaseClient) {
  const read = () =>
    Promise.all([
      supabase.from("weekly").select("*, albums(*), profiles!weekly_picked_by_fkey(display_name, username, hue)").order("week", { ascending: false }).limit(1),
      supabase.from("clashes").select(CLASH_SELECT).eq("kind", "crew").gt("ends_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(1),
    ]);
  let [w, c] = await read();
  if (!w.data?.[0] || w.data[0].week < monday() || !c.data?.[0]) {
    await supabase.rpc("ensure_rounds");
    [w, c] = await read();
  }
  return { weekly: (w.data?.[0] ?? null) as unknown as Weekly | null, clash: (c.data?.[0] ?? null) as unknown as Clash | null };
}

/** This week's quiz, written from the crew's own records the first time someone opens it. */
export async function currentQuiz(supabase: SupabaseClient): Promise<{ week: string; questions: Question[] } | null> {
  const week = monday();
  const { data } = await supabase.from("quizzes").select("week, questions").eq("week", week).maybeSingle();
  if (data) return data as { week: string; questions: Question[] };
  const [{ data: logs }, { data: notes }, { data: people }] = await Promise.all([
    supabase.from("logs").select("album_id, rating, user_id, albums(*), profiles!logs_user_id_fkey(display_name)").order("created_at", { ascending: false }).limit(1000),
    supabase.from("album_notes").select("album_id, facts").eq("found", true).limit(1000),
    supabase.from("profiles").select("display_name"),
  ]);
  const rows = (logs ?? []) as unknown as { album_id: string; rating: number | null; user_id: string; albums: Album; profiles: { display_name: string } }[];
  const fives = new Map<string, Map<string, string>>();
  for (const r of rows) if (Number(r.rating) === 5) fives.set(r.album_id, (fives.get(r.album_id) ?? new Map()).set(r.user_id, r.profiles.display_name));
  const questions = makeQuiz(week, {
    albums: [...new Map(rows.map((r) => [r.album_id, r.albums])).values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
    notes: ((notes ?? []) as { album_id: string; facts: unknown }[]).filter((n) => Array.isArray(n.facts)).sort((a, b) => (a.album_id < b.album_id ? -1 : 1)) as never,
    fives: [...fives].filter(([, m]) => m.size === 1).map(([album_id, m]) => ({ album_id, name: [...m.values()][0] })).sort((a, b) => (a.album_id < b.album_id ? -1 : 1)),
    members: (people ?? []).map((p) => p.display_name as string).sort(),
  });
  if (questions.length < 4) return null;
  await supabase.from("quizzes").upsert({ week, questions }, { onConflict: "week", ignoreDuplicates: true });
  // Two people may have opened it at once: everyone gets the one that was saved.
  const { data: kept } = await supabase.from("quizzes").select("week, questions").eq("week", week).maybeSingle();
  return kept as { week: string; questions: Question[] } | null;
}

export { today };
