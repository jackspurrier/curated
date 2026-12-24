import type { SupabaseClient } from "@supabase/supabase-js";
import type { Album } from "./types";
import { tallies } from "./picks";
import { timeAgo } from "./time";

type Person = { username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; };
type Row = { user_id: string; album_id: string; rating: number | null; score: number | null; review: string; created_at: string; albums: Album; profiles: Person; log_likes: { user_id: string }[]; log_comments: { count: number }[] };

/** What the crew's playing, for the dig page: the record rows and who's been most active. */
export async function spinning(supabase: SupabaseClient, me: string) {
  const now = Date.now();
  const [{ data }, { data: mine }] = await Promise.all([
    supabase
      .from("logs")
      .select("user_id, album_id, rating, score, review, created_at, albums(id, title, artist, artwork_url, kind, year, genre), log_likes(user_id), log_comments!log_comments_log_id_fkey(count), profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip)")
      .gte("created_at", new Date(now - 90 * 864e5).toISOString())
      .order("created_at", { ascending: false })
      .limit(600),
    supabase.from("logs").select("album_id").eq("user_id", me),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const t = tallies(
    rows.map((r) => ({
      ...r,
      rating: r.rating == null ? null : Number(r.rating),
      score: r.score == null ? null : Number(r.score),
      name: r.profiles.display_name,
      album: r.albums,
      buzz: r.log_likes.filter((l) => l.user_id !== r.user_id).length + (r.log_comments[0]?.count ?? 0),
    })),
    now
  );
  const heard = new Set((mine ?? []).map((r) => r.album_id as string));
  const names = (p: Map<string, string>) => {
    const n = [...p.values()].map((x) => x.split(" ")[0]);
    return n.length > 2 ? `${n[0]}, ${n[1]} +${n.length - 2}` : n.join(" & ");
  };
  const week = new Date(now - 7 * 864e5).toISOString();
  const active = new Map<string, { p: Person; n: number }>();
  for (const r of rows) if (r.created_at >= week) active.set(r.user_id, { p: r.profiles, n: (active.get(r.user_id)?.n ?? 0) + 1 });
  const line = (a: (typeof t.recent)[number]) => ({ album: a.album, line: `★ ${t.avg(a).toFixed(2)} · ${names(a.people)}` });
  return {
    residents: [...active.values()].sort((a, b) => b.n - a.n).slice(0, 8),
    rows: [
      {
        key: "spinning",
        label: "now spinning",
        hint: "what the others are playing that you haven't rated",
        empty: "You've rated everything the others are playing.",
        items: t.recent.filter((a) => !heard.has(a.album.id) && [...a.people.keys()].some((id) => id !== me)).slice(0, 20).map((a) => ({ album: a.album, line: `${names(a.people)} · ${timeAgo(a.latest)}` })),
      },
      { key: "wheelups", label: "wheel ups", hint: "rated by a few of you, or getting a reaction", empty: "Nothing's earned one yet. It takes two curators rating a record, or a review that gets people going.", items: t.wheelUps.map(line) },
      { key: "topshelf", label: "top shelf", hint: "everything averaging 4.5 or more", empty: "Nothing at 4.5 or above yet.", items: t.topShelf.map(line) },
    ],
  };
}
