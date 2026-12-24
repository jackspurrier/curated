import type { SupabaseClient } from "@supabase/supabase-js";
import { badgeName } from "./badges";
import type { FeedLog } from "./types";

type Who = { username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; };
/** Something that happened besides a rating: a gig, a clash, a quiz score, a post. */
export type Moment = { key: string; at: string; user_id: string | null; who: Who | null; text: string; quote?: string; href: string; go: string };
export type FeedItem = { kind: "log"; at: string; log: FeedLog } | { kind: "stack"; at: string; logs: FeedLog[] } | { kind: "moment"; at: string; moment: Moment };

const P = "username, display_name, hue, og, resident, vip";
export const MOMENT_SHAPES: [string, string][] = [
  ["quiz_scores", `week, user_id, score, created_at, profiles!quiz_scores_user_id_fkey(${P})`],
  ["clash_votes", `clash_id, user_id, pick, take, created_at, profiles!clash_votes_user_id_fkey(${P}), clashes(kind, created_by, a:albums!clashes_album_a_fkey(title), b:albums!clashes_album_b_fkey(title))`],
  ["gig_people", `gig_id, user_id, status, rating, review, updated_at, profiles!gig_people_user_id_fkey(${P}), gigs(artist, venue, on_date)`],
  ["weekly_posts", `id, week, user_id, body, created_at, profiles!weekly_posts_user_id_fkey(${P}), weekly(albums(title))`],
  ["user_badges", `user_id, badge, earned_at, profiles!user_badges_user_id_fkey(${P})`],
  ["clashes", `id, kind, ends_at, a:albums!clashes_album_a_fkey(title), b:albums!clashes_album_b_fkey(title), clash_votes(pick)`],
];

/** Everything besides ratings from the last few weeks, newest first. */
export async function moments(supabase: SupabaseClient, since: string): Promise<Moment[]> {
  const sel = Object.fromEntries(MOMENT_SHAPES);
  const now = new Date().toISOString();
  const [q, v, g, w, c, b] = await Promise.all([
    supabase.from("quiz_scores").select(sel.quiz_scores).gte("created_at", since).limit(40),
    supabase.from("clash_votes").select(sel.clash_votes).gte("created_at", since).limit(60),
    supabase.from("gig_people").select(sel.gig_people).gte("updated_at", since).in("status", ["going", "went"]).limit(40),
    supabase.from("weekly_posts").select(sel.weekly_posts).gte("created_at", since).order("created_at", { ascending: false }).limit(30),
    supabase.from("clashes").select(sel.clashes).gte("ends_at", since).lt("ends_at", now).limit(20),
    supabase.from("user_badges").select(sel.user_badges).gte("earned_at", since).order("earned_at", { ascending: false }).limit(30),
  ]);
  type T = { title: string };
  const out: Moment[] = [];
  for (const x of (b.data ?? []) as unknown as { user_id: string; badge: string; earned_at: string; profiles: Who }[]) {
    const name = badgeName(x.badge);
    if (name) out.push({ key: `b${x.badge}${x.user_id}`, at: x.earned_at, user_id: x.user_id, who: x.profiles, text: x.badge === "super" ? "was made a super user" : `earned a badge: ${name}`, href: "/badges", go: "see them all" });
  }
  for (const x of (q.data ?? []) as unknown as { week: string; user_id: string; score: number; created_at: string; profiles: Who }[])
    out.push({ key: `q${x.week}${x.user_id}`, at: x.created_at, user_id: x.user_id, who: x.profiles, text: `got ${x.score} in the quiz`, href: "/quiz", go: "beat it" });
  for (const x of (v.data ?? []) as unknown as { clash_id: string; user_id: string; pick: "a" | "b"; take: string; created_at: string; profiles: Who; clashes: { created_by: string | null; a: T; b: T } | null }[]) {
    if (!x.clashes) continue;
    const [win, lose] = x.pick === "a" ? [x.clashes.a, x.clashes.b] : [x.clashes.b, x.clashes.a];
    out.push({ key: `v${x.clash_id}${x.user_id}`, at: x.created_at, user_id: x.user_id, who: x.profiles, text: `backed ${win.title} over ${lose.title}`, quote: x.take || undefined, href: `/clash/${x.clash_id}`, go: "pick a side" });
  }
  for (const x of (g.data ?? []) as unknown as { gig_id: string; user_id: string; status: string; rating: number | null; review: string; updated_at: string; profiles: Who; gigs: { artist: string; venue: string } | null }[])
    if (x.gigs)
      out.push({ key: `g${x.gig_id}${x.user_id}`, at: x.updated_at, user_id: x.user_id, who: x.profiles, text: x.status === "went" ? `saw ${x.gigs.artist} at ${x.gigs.venue}${x.rating ? `, ${Number(x.rating)}★` : ""}` : `is off to see ${x.gigs.artist} at ${x.gigs.venue}`, quote: x.review || undefined, href: `/gigs/${x.gig_id}`, go: x.status === "went" ? "see the night" : "join them" });
  for (const x of (w.data ?? []) as unknown as { id: string; user_id: string; body: string; created_at: string; profiles: Who; weekly: { albums: T } | null }[])
    out.push({ key: `w${x.id}`, at: x.created_at, user_id: x.user_id, who: x.profiles, text: `on ${x.weekly?.albums.title ?? "the record of the week"}`, quote: x.body, href: "/week", go: "join in" });
  for (const x of (c.data ?? []) as unknown as { id: string; ends_at: string; a: T; b: T; clash_votes: { pick: string }[] }[]) {
    if (!x.clash_votes.length) continue;
    const a = x.clash_votes.filter((y) => y.pick === "a").length;
    const b = x.clash_votes.length - a;
    out.push({ key: `c${x.id}`, at: x.ends_at, user_id: null, who: null, text: a === b ? `${x.a.title} v ${x.b.title} ended level, ${a} each` : `${a > b ? x.a.title : x.b.title} beat ${a > b ? x.b.title : x.a.title}, ${Math.max(a, b)}–${Math.min(a, b)}`, href: `/clash/${x.id}`, go: "see how" });
  }
  return out.sort((x, y) => (x.at < y.at ? 1 : -1));
}

const plain = (l: FeedLog) => !l.review && !l.tags?.length && !l.replies?.length && !l.log_likes?.length && !(l.log_comments?.[0]?.count ?? 0);

/** One list by time. A run of ratings without a word, by one person within the hour, becomes a single stack. */
export function weave(logs: FeedLog[], extra: Moment[]): FeedItem[] {
  const items: FeedItem[] = [];
  const oldest = logs.length ? logs[logs.length - 1].created_at : "";
  const all = [...logs.map((l) => ({ at: l.created_at, log: l, moment: null as Moment | null })), ...extra.filter((m) => m.at >= oldest).map((m) => ({ at: m.at, log: null as FeedLog | null, moment: m }))].sort((a, b) => (a.at < b.at ? 1 : -1));
  for (const x of all) {
    if (x.moment) {
      items.push({ kind: "moment", at: x.at, moment: x.moment });
      continue;
    }
    const l = x.log!;
    const last = items[items.length - 1];
    if (plain(l) && last?.kind === "stack" && last.logs[0].user_id === l.user_id && Date.parse(last.logs[last.logs.length - 1].created_at) - Date.parse(l.created_at) < 36e5) last.logs.push(l);
    else items.push(plain(l) ? { kind: "stack", at: x.at, logs: [l] } : { kind: "log", at: x.at, log: l });
  }
  return items.map((i) => (i.kind === "stack" && i.logs.length === 1 ? { kind: "log", at: i.at, log: i.logs[0] } : i));
}
