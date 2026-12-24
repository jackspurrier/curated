"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureAlbum } from "@/app/actions";
import { solveScores, nextOpponent, nextPair, pairKey, type Duel } from "@/lib/score";
import { ROUNDS, type Side } from "@/lib/clash";
import { artistKey } from "@/lib/similar";
import type { Question } from "@/lib/quiz";
import type { Album } from "@/lib/types";
import { today } from "@/lib/week";

type Db = Awaited<ReturnType<typeof createClient>>;
async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub as string | undefined;
  if (!id) redirect("/login");
  return { supabase, me: id };
}

/* ---------- Which is better? ---------- */

export type VersusAlbum = Pick<Album, "id" | "title" | "artist" | "artwork_url"> & { score: number };
export type Versus = { a: VersusAlbum; b: VersusAlbum } | null;

async function board(supabase: Db, me: string) {
  const [{ data: logs }, { data: duels }] = await Promise.all([
    supabase.from("logs").select("id, album_id, rating, score, albums(id, title, artist, artwork_url)").eq("user_id", me).order("listened_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("duels").select("winner, loser").eq("user_id", me),
  ]);
  type L = { id: string; album_id: string; rating: number | null; score: number | null; albums: Omit<VersusAlbum, "score"> };
  // Your latest rating of each record is the one that counts.
  const latest = new Map<string, L>();
  for (const l of (logs ?? []) as unknown as L[]) if (l.rating != null && !latest.has(l.album_id)) latest.set(l.album_id, l);
  const ratings = new Map([...latest].map(([id, l]) => [id, Number(l.rating)]));
  const all = (duels ?? []) as Duel[];
  return { latest, ratings, duels: all, scores: solveScores(ratings, all) };
}
type Board = Awaited<ReturnType<typeof board>>;

const side = (b: Board, id: string): VersusAlbum => ({ ...b.latest.get(id)!.albums, score: b.scores.get(id)! });

/** Save any scores that moved. */
async function settle(supabase: Db, b: Board) {
  const moved = [...b.latest.values()].filter((l) => Number(l.score) !== b.scores.get(l.album_id));
  await Promise.all(moved.map((l) => supabase.from("logs").update({ score: b.scores.get(l.album_id) }).eq("id", l.id)));
}

const choose = (b: Board, target: string | null, skipped: string[]): Versus => {
  const skip = new Set(skipped);
  if (target) {
    const o = nextOpponent(target, b.ratings, b.scores, b.duels, skip);
    return o ? { a: side(b, target), b: side(b, o) } : null;
  }
  const p = nextPair(b.ratings, b.scores, b.duels, skip);
  return p ? { a: side(b, p[0]), b: side(b, p[1]) } : null;
};

/** Two records on the same stars to choose between: around one you've just rated, or anywhere on your shelf. */
export async function versus(target: string | null, skipped: string[] = []): Promise<Versus> {
  const { supabase, me } = await requireUser();
  const b = await board(supabase, me);
  await settle(supabase, b); // ratings can change without a pick
  return choose(b, target, skipped.slice(0, 200));
}

export async function pickBetter(winner: string, loser: string, target: string | null, skipped: string[] = []): Promise<{ winner: number; loser: number; next: Versus } | { error: string }> {
  const { supabase, me } = await requireUser();
  const { error } = await supabase.from("duels").upsert({ user_id: me, winner, loser, created_at: new Date().toISOString() }, { onConflict: "user_id,pair" });
  if (error) return { error: "That didn't save. Try again." };
  const b = await board(supabase, me);
  await settle(supabase, b);
  return { winner: b.scores.get(winner) ?? 0, loser: b.scores.get(loser) ?? 0, next: choose(b, target, [...skipped.slice(0, 200), pairKey(winner, loser)]) };
}

/* ---------- Clash ---------- */

export async function startClash(a: string, b: string) {
  const { supabase, me } = await requireUser();
  if (!a || !b || a === b) return { error: "Pick two different records." };
  await Promise.all([ensureAlbum(a), ensureAlbum(b)]);
  const { data, error } = await supabase
    .from("clashes")
    .insert({ kind: "curator", album_a: a, album_b: b, created_by: me, ends_at: new Date(Date.now() + 30 * 864e5).toISOString() })
    .select("id")
    .single();
  if (error) return { error: "Couldn't start that clash. Try again." };
  revalidatePath("/clash");
  return { id: data.id as string };
}

export async function voteClash(clashId: string, pick: Side, rounds: Record<string, Side>, take: string) {
  const { supabase, me } = await requireUser();
  if (pick !== "a" && pick !== "b") return { error: "Pick a winner first." };
  const clean: Record<string, Side> = {};
  for (const r of ROUNDS) if (rounds[r.k] === "a" || rounds[r.k] === "b") clean[r.k] = rounds[r.k];
  const { error } = await supabase.from("clash_votes").upsert({ clash_id: clashId, user_id: me, pick, rounds: clean, take: take.trim().slice(0, 280) }, { onConflict: "clash_id,user_id" });
  if (error) return { error: "That didn't save. The clash may have closed." };
  // If you've rated both, your vote also settles which sits higher on your shelf.
  const { data: c } = await supabase.from("clashes").select("album_a, album_b").eq("id", clashId).single();
  if (c) {
    const [winner, loser] = pick === "a" ? [c.album_a, c.album_b] : [c.album_b, c.album_a];
    const b = await board(supabase, me);
    if (b.ratings.has(winner) && b.ratings.has(loser)) {
      await supabase.from("duels").upsert({ user_id: me, winner, loser, created_at: new Date().toISOString() }, { onConflict: "user_id,pair" });
      await settle(supabase, await board(supabase, me));
    }
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function agreeClash(clashId: string, voter: string, agree: boolean | null) {
  const { supabase, me } = await requireUser();
  if (agree === null) await supabase.from("clash_agrees").delete().eq("clash_id", clashId).eq("voter", voter).eq("user_id", me);
  else await supabase.from("clash_agrees").upsert({ clash_id: clashId, voter, user_id: me, agree }, { onConflict: "clash_id,voter,user_id" });
  revalidatePath(`/clash/${clashId}`);
}

export async function dropClash(clashId: string) {
  const { supabase, me } = await requireUser();
  await supabase.from("clashes").delete().eq("id", clashId).eq("created_by", me);
  revalidatePath("/clash");
}

/* ---------- Record of the week ---------- */

export async function postWeekly(week: string, body: string) {
  const { supabase, me } = await requireUser();
  const text = body.trim().slice(0, 1000);
  if (!text) return { error: "Write something first." };
  const { error } = await supabase.from("weekly_posts").insert({ week, user_id: me, body: text });
  if (error) return { error: "That didn't send. Try again." };
  revalidatePath("/week");
  return { ok: true };
}

export async function deleteWeeklyPost(id: string) {
  const { supabase, me } = await requireUser();
  await supabase.from("weekly_posts").delete().eq("id", id).eq("user_id", me);
  revalidatePath("/week");
}

/* ---------- Gigs ---------- */

export type GigInput = {
  gigId?: string;
  artist: string;
  venue: string;
  city: string;
  date: string;
  status: "want" | "going" | "went";
  rating?: number | null;
  review?: string;
  bestSong?: string;
  withUsers?: string[];
  /** People who aren't on curated. */
  withNames?: string[];
  source?: { id: string; url: string | null };
};

export async function saveGig(g: GigInput) {
  const { supabase, me } = await requireUser();
  let id = g.gigId;
  let date = g.date;
  if (id) {
    const { data } = await supabase.from("gigs").select("on_date").eq("id", id).single();
    if (!data) return { error: "That gig's gone." };
    date = data.on_date;
  } else {
    const artist = g.artist.trim().slice(0, 120);
    const venue = g.venue.trim().slice(0, 120);
    if (!artist || !venue || !/^\d{4}-\d{2}-\d{2}$/.test(g.date)) return { error: "Add the artist, venue and date." };
    const key = artistKey(artist) || artist.toLowerCase();
    // The same night added twice is one gig.
    const { data: same } = await supabase.from("gigs").select("id").eq("artist_key", key).eq("on_date", g.date).limit(1);
    id = same?.[0]?.id;
    if (!id) {
      const url = g.source?.url && /^https:\/\//.test(g.source.url) && g.source.url.length <= 600 ? g.source.url : null;
      const { data, error } = await supabase
        .from("gigs")
        .insert({ artist, artist_key: key, venue, city: g.city.trim().slice(0, 80), on_date: g.date, url, source: g.source ? "ticketmaster" : "curator", source_id: g.source ? `tm_${g.source.id}` : null, added_by: me })
        .select("id")
        .single();
      if (error) return { error: "Couldn't add that gig. Try again." };
      id = data.id as string;
    }
  }
  if (g.status === "went" && date > today()) return { error: "That one hasn't happened yet." };
  const went = g.status === "went";
  const { error } = await supabase.from("gig_people").upsert(
    {
      gig_id: id,
      user_id: me,
      status: g.status,
      rating: went && g.rating ? Math.round(g.rating * 2) / 2 : null,
      review: went ? (g.review ?? "").trim().slice(0, 2000) : "",
      best_song: went ? (g.bestSong ?? "").trim().slice(0, 120) : "",
      with_users: (g.withUsers ?? []).filter((x) => x !== me).slice(0, 12),
      with_names: [...new Set((g.withNames ?? []).map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 12),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "gig_id,user_id" }
  );
  if (error) return { error: "That didn't save. Try again." };
  revalidatePath("/", "layout");
  return { ok: true, id };
}

export async function leaveGig(gigId: string) {
  const { supabase, me } = await requireUser();
  await supabase.from("gig_people").delete().eq("gig_id", gigId).eq("user_id", me);
  revalidatePath("/", "layout");
}

export type Listing = { id: string; artist: string; venue: string; city: string; date: string; url: string | null };

/** UK dates for artists you rate or want to see, from Ticketmaster. Null when no key has been set up. */
export async function gigListings(): Promise<Listing[] | null> {
  const { supabase, me } = await requireUser();
  const apikey = process.env.TICKETMASTER_API_KEY;
  if (!apikey) return null;
  const [{ data: live }, { data: rated }] = await Promise.all([
    supabase.from("listen_list").select("albums(artist)").eq("user_id", me).eq("kind", "live").order("added_at", { ascending: false }).limit(15),
    supabase.from("logs").select("albums(artist)").eq("user_id", me).gte("rating", 4).order("score", { ascending: false }).limit(25),
  ]);
  const names = [...new Map([...(live ?? []), ...(rated ?? [])].map((r) => (r.albums as unknown as { artist: string }).artist).map((n) => [artistKey(n), n])).entries()].filter(([k]) => k).slice(0, 16);
  type Ev = { id: string; url?: string; dates?: { start?: { localDate?: string }; status?: { code?: string } }; _embedded?: { venues?: { name?: string; city?: { name?: string } }[]; attractions?: { name?: string }[] } };
  const out: Listing[] = [];
  // Ticketmaster allows five requests a second; answers are kept for half a day.
  for (let i = 0; i < names.length; i += 4) {
    const batch = await Promise.all(
      names.slice(i, i + 4).map(async ([k, n]) => {
        try {
          const q = new URLSearchParams({ apikey, keyword: n, countryCode: "GB", classificationName: "music", sort: "date,asc", size: "10" });
          const res = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${q}`, { next: { revalidate: 43200 }, signal: AbortSignal.timeout(6000) });
          if (!res.ok) return [];
          const evs = ((await res.json())._embedded?.events ?? []) as Ev[];
          return evs
            .filter((e) => e.dates?.start?.localDate && e.dates.status?.code !== "cancelled" && e._embedded?.attractions?.some((a) => artistKey(a.name ?? "") === k))
            .map((e) => ({ id: e.id, artist: n, venue: e._embedded?.venues?.[0]?.name ?? "Venue to be confirmed", city: e._embedded?.venues?.[0]?.city?.name ?? "", date: e.dates!.start!.localDate!, url: e.url?.startsWith("https://") ? e.url : null }));
        } catch {
          return [];
        }
      })
    );
    out.push(...batch.flat());
    if (i + 4 < names.length) await new Promise((r) => setTimeout(r, 850));
  }
  // One row per artist, night and place (Ticketmaster lists VIP packages separately).
  return [...new Map(out.map((l) => [`${artistKey(l.artist)}|${l.date}|${l.city}`, l])).values()].filter((l) => l.date >= today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40);
}

/** Admin only (checked by the database): give or take back the super user badge. */
export async function setSuper(personId: string, on: boolean) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_super", { p_person: personId, p_on: on });
  revalidatePath("/", "layout");
  return error ? { error: "That didn't save." } : { ok: true };
}

/* ---------- Picks and quiz ---------- */

export async function passOnPick(albumId: string) {
  const { supabase, me } = await requireUser();
  await supabase.from("pick_skips").upsert({ user_id: me, album_id: albumId.slice(0, 80) }, { onConflict: "user_id,album_id", ignoreDuplicates: true });
}

export async function markQuiz(week: string, answers: number[]) {
  const { supabase, me } = await requireUser();
  const { data } = await supabase.from("quizzes").select("questions").eq("week", week).maybeSingle();
  if (!data) return { error: "That quiz has gone." };
  const qs = data.questions as Question[];
  const given = qs.map((_, i) => (Number.isInteger(answers[i]) ? Math.max(-1, Math.min(9, answers[i])) : -1));
  const score = qs.filter((q, i) => q.answer === given[i]).length;
  const { error } = await supabase.from("quiz_scores").insert({ week, user_id: me, score, answers: given });
  if (error && error.code !== "23505") return { error: "That didn't save. Try again." };
  revalidatePath("/quiz");
  return { ok: true };
}
