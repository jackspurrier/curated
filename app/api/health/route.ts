import { NextResponse } from "next/server";
import { MOMENT_SHAPES } from "@/lib/feed";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const ALBUM = "id, title, artist, artwork_url";
/** The shapes of the app's bigger queries. Run signed out, so the database refuses the rows (42501), but only after checking it understands the question. */
const SHAPES: [string, string][] = [
  ["logs", "*, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)"],
  ["logs", "user_id, album_id, rating, score, review, tags, quiet, created_at, albums(id, title, artist, artwork_url, kind, year, genre), log_likes(user_id), log_comments!log_comments_log_id_fkey(count), profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip)"],
  ["duels", "winner, loser"],
  ["clashes", `*, a:albums!clashes_album_a_fkey(${ALBUM}, year), b:albums!clashes_album_b_fkey(${ALBUM}, year), by:profiles!clashes_created_by_fkey(display_name, username, hue), clash_votes(user_id, pick)`],
  ["clash_votes", "user_id, pick, rounds, take, clashes(album_a, album_b), profiles!clash_votes_user_id_fkey(username, display_name, hue, og, resident, vip)"],
  ["clash_agrees", "voter, user_id, agree"],
  ["weekly", "*, albums(*), profiles!weekly_picked_by_fkey(display_name, username, hue)"],
  ["weekly_posts", "id, user_id, body, created_at, profiles!weekly_posts_user_id_fkey(username, display_name, hue, og, resident, vip)"],
  ["gigs", "id, artist, venue, city, on_date, source_id, gig_people(user_id, status, rating, profiles!gig_people_user_id_fkey(display_name, hue))"],
  ["gig_people", "status, rating, review, best_song, with_users, with_names, gigs(id, artist, venue, city, on_date), profiles!gig_people_user_id_fkey(username, display_name, hue, og, resident, vip)"],
  ["gig_people", "gig_id, profiles!gig_people_user_id_fkey(display_name), gigs(artist, on_date, gig_people(user_id))"],
  ["quiz_scores", "user_id, score, answers, created_at, profiles!quiz_scores_user_id_fkey(username, display_name, hue)"],
  ["quizzes", "week, questions"],
  ["invite_links", "code, claimed_at, used, profiles!invite_links_joined_fkey(display_name)"],
  ...MOMENT_SHAPES,
  ["similar_artists", "artist_key, artist, albums, fetched_at"],
  ["pick_skips", "album_id"],
  ["album_notes", "album_id, summary, facts, albums(*)"],
  ["listen_list", "album_id, kind, albums(*), profiles!listen_list_user_id_fkey(display_name, hue, username, og, resident, vip)"],
];

export async function GET() {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const checks = await Promise.all(SHAPES.map(async ([t, s]) => ({ t, code: (await db.from(t).select(s).limit(1)).error?.code ?? "ok" })));
  const fine = new Set(["ok", "42501"]);
  const facts = (await db.from("album_notes").select("album_id").filter("facts", "cs", JSON.stringify([{ label: "label", values: ["x"] }])).limit(1)).error?.code ?? "ok";
  const bad = [...checks, { t: "facts filter", code: facts }].filter((c) => !fine.has(c.code));
  return NextResponse.json({ ok: bad.length === 0, checked: checks.length + 1, bad }, { headers: { "Cache-Control": "no-store" } });
}
