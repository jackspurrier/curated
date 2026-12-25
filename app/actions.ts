"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { lookupAlbum, normKey, findArtistId, search as searchApple } from "@/lib/itunes";
import { lookupRare, searchRare } from "@/lib/musicbrainz";
import { previewLink, type LinkPreview } from "@/lib/linkpreview";
import { findSpotifyUrl } from "@/lib/spotify";
import { EMOJIS } from "@/lib/emoji";
import { seasonFor } from "@/lib/season";
import { cleanTags, themesIn, themesOf } from "@/lib/themes";
import { savedNotes, fetchAndSaveNotes } from "@/lib/notes";
import type { Notes } from "@/lib/wikipedia";

async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub as string | undefined;
  if (!id) redirect("/login");
  return { supabase, user: { id } };
}

/**
 * Make sure an album is in the shared cache. Returns the album row.
 * Ids say where a record came from: digits for Apple, mb_ for MusicBrainz, c_ for curator-added.
 * Slow extras (the Spotify link, the artist id) are filled in after the page has been sent.
 */
export async function ensureAlbum(id: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("albums").select("*").eq("id", id).maybeSingle();
  if (existing) {
    const needsSpotify = existing.spotify_url == null && /^\d+$/.test(id);
    if (needsSpotify || (!existing.artist_id && existing.source !== "curator")) after(() => backfillAlbum(supabase, existing));
    return existing;
  }
  if (id.startsWith("c_")) return null;
  const album = id.startsWith("mb_") ? await lookupRare(id.slice(3)) : await lookupAlbum(id);
  if (!album) return null;
  const row = { ...album, spotify_url: null, norm_key: normKey(album.artist, album.title) };
  await supabase.from("albums").upsert(row);
  after(() => backfillAlbum(supabase, row));
  return row;
}

// Takes the client made during the request: cookies can't be read once the page has been sent.
async function backfillAlbum(
  supabase: Awaited<ReturnType<typeof createClient>>,
  a: { id: string; title: string; artist: string; spotify_url?: string | null; artist_id?: string | null }
) {
  const patch: Record<string, string> = {};
  const apple = /^\d+$/.test(a.id);
  if (a.spotify_url == null && apple) {
    // "" means "looked, found nothing": the page then uses a Spotify search, and we don't look again.
    patch.spotify_url = (await findSpotifyUrl(a)) ?? "";
  }
  if (!a.artist_id) {
    const id = apple ? (await lookupAlbum(a.id))?.artist_id : await findArtistId(a.artist);
    if (id) patch.artist_id = id;
  }
  if (Object.keys(patch).length) await supabase.from("albums").update(patch).eq("id", a.id);
}

export type LogInput = {
  id?: string;
  albumId: string;
  rating: number | null;
  loved: boolean;
  review: string;
  listenedOn: string;
  relisten: boolean;
  /** Where it was rated (city-level), or null to leave it off. */
  city?: string | null;
  country?: string | null;
  lat?: number | null;
  /** Up to three favourite tracks, in order. */
  topTracks?: string[];
  /** What got them: theme ids. Left out means leave alone. */
  tags?: string[];
  /** Keep it off the cypher. Left out means leave alone. */
  quiet?: boolean;
};

export async function saveLog(input: LogInput) {
  const { supabase, user } = await requireUser();
  await ensureAlbum(input.albumId);
  const row = {
    user_id: user.id,
    album_id: input.albumId,
    rating: input.rating && input.rating >= 0.5 ? Math.round(input.rating * 2) / 2 : null,
    loved: input.loved,
    review: input.review.trim().slice(0, 4000),
    listened_on: input.listenedOn,
    relisten: input.relisten,
    city: input.city ? input.city.slice(0, 80) : null,
    country: input.city && input.country ? input.country.slice(0, 2).toUpperCase() : null,
    season: seasonFor(input.listenedOn, input.lat),
    top_tracks: (input.topTracks ?? []).map((t) => t.trim().slice(0, 120)).filter(Boolean).slice(0, 3),
    ...(input.tags ? { tags: cleanTags(input.tags) } : {}),
    ...(typeof input.quiet === "boolean" ? { quiet: input.quiet } : {}),
  };
  const { data: saved, error } = input.id
    ? await supabase.from("logs").update(row).eq("id", input.id).eq("user_id", user.id).select("id").single()
    : await supabase.from("logs").insert(row).select("id").single();
  if (error) return { error: error.message };
  await syncMentions(supabase, user.id, saved.id, null, row.review);
  // Logging an album takes it off your listen list.
  await supabase.from("listen_list").delete().eq("user_id", user.id).eq("album_id", input.albumId).eq("kind", "listen");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Tag a record you rated earlier. */
export async function tagLog(id: string, tags: string[]) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("logs").update({ tags: cleanTags(tags) }).eq("id", id).eq("user_id", user.id);
  return error ? { error: "That didn't save. Try again." } : { ok: true };
}

/** Themes worth offering for a record: what the crew tapped, then what its liner notes mention. */
export async function suggestTags(albumId: string): Promise<string[]> {
  const { supabase } = await requireUser();
  const [{ data: said }, notes] = await Promise.all([supabase.from("logs").select("tags, review").eq("album_id", albumId).limit(30), savedNotes(supabase, albumId)]);
  const n = new Map<string, number>();
  for (const l of said ?? []) for (const [id, w] of themesOf(l as { tags: string[]; review: string })) n.set(id, (n.get(id) ?? 0) + w * 2);
  if (notes?.found) for (const id of themesIn([notes.summary, ...notes.sections.map((s) => s.text)].join(". "))) n.set(id, (n.get(id) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1]).map(([id]) => id).slice(0, 5);
}

export async function deleteLog(id: string) {
  const { supabase, user } = await requireUser();
  await supabase.from("logs").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath("/", "layout");
}

export async function toggleReaction(logId: string, emoji: string, on: boolean) {
  const { supabase, user } = await requireUser();
  if (!(EMOJIS as readonly string[]).includes(emoji)) return;
  if (on) await supabase.from("log_likes").delete().eq("log_id", logId).eq("user_id", user.id).eq("emoji", emoji);
  else await supabase.from("log_likes").insert({ log_id: logId, user_id: user.id, emoji });
  revalidatePath("/", "layout");
}

export type Crate = "listen" | "vinyl" | "live" | "own";

/** Save an album to one of your crates (to listen to, to buy on vinyl, to see live), or take it off. */
export async function toggleListen(albumId: string, onList: boolean, kind: Crate = "listen") {
  const { supabase, user } = await requireUser();
  if (onList) {
    await supabase.from("listen_list").delete().eq("user_id", user.id).eq("album_id", albumId).eq("kind", kind);
  } else {
    await ensureAlbum(albumId);
    await supabase.from("listen_list").upsert({ user_id: user.id, album_id: albumId, kind }, { onConflict: "user_id,album_id,kind", ignoreDuplicates: true });
    // Once you own it, it's off the wanted-on-vinyl list.
    if (kind === "own") await supabase.from("listen_list").delete().eq("user_id", user.id).eq("album_id", albumId).eq("kind", "vinyl");
  }
  revalidatePath("/", "layout");
}

export async function setTop4(albumIds: string[]) {
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").update({ top4: albumIds.slice(0, 5) }).eq("id", user.id);
  revalidatePath("/", "layout");
}

export async function updateProfile(form: FormData) {
  const { supabase, user } = await requireUser();
  const username = String(form.get("username") || "")
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);
  const display_name = String(form.get("display_name") || "").trim().slice(0, 40);
  const bio = String(form.get("bio") || "").trim().slice(0, 160);
  if (username.length < 2) return { error: "Usernames need at least 2 letters or numbers." };
  const { error } = await supabase
    .from("profiles")
    .update({ username, display_name: display_name || username, bio, onboarded: true })
    .eq("id", user.id);
  if (error) return { error: error.code === "23505" ? "That username is taken." : error.message };
  revalidatePath("/", "layout");
  return { ok: true, username };
}

export async function inviteFriend(email: string) {
  const { supabase, user } = await requireUser();
  const clean = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return { error: "That doesn't look like an email." };
  const { error } = await supabase.from("allowed_emails").insert({ email: clean, invited_by: user.id });
  if (error) return { error: error.code === "23505" ? "They're already invited." : error.message };
  revalidatePath("/invite");
  return { ok: true };
}

export async function addComment(logId: string, body: string) {
  const { supabase, user } = await requireUser();
  const text = body.trim().slice(0, 2000);
  if (!text) return { error: "Write something first." };
  const { data, error } = await supabase
    .from("log_comments")
    .insert({ log_id: logId, user_id: user.id, body: text })
    .select("*, profiles!log_comments_user_id_fkey(username, display_name, hue, og, resident, vip)")
    .single();
  if (error) return { error: error.message };
  await syncMentions(supabase, user.id, logId, data.id, text);
  revalidatePath(`/review/${logId}`);
  revalidatePath("/");
  return { ok: true, comment: data };
}

type Client = Awaited<ReturnType<typeof createClient>>;

/** Turn @usernames in a review or reply into mentions, so those friends see it in their inbox. */
async function syncMentions(supabase: Client, me: string, logId: string, commentId: string | null, text: string) {
  const names = [...new Set([...text.matchAll(/@([a-z0-9_]{2,20})/gi)].map((m) => m[1].toLowerCase()))].slice(0, 20);
  // Editing a review replaces its mentions; a reply's are written once.
  if (!commentId) await supabase.from("mentions").delete().eq("log_id", logId).is("comment_id", null).eq("from_user", me);
  if (!names.length) return;
  const { data: people } = await supabase.from("profiles").select("id").in("username", names);
  const rows = (people ?? []).filter((p) => p.id !== me).map((p) => ({ log_id: logId, comment_id: commentId, from_user: me, to_user: p.id }));
  // One at a time: someone who has blocked you can't be tagged, and that shouldn't stop the rest.
  for (const r of rows) await supabase.from("mentions").insert(r);
}

/** Suggest an album to friends, with a line on why they'd like it. */
export async function suggestAlbum(albumId: string, to: string[], note: string) {
  const { supabase, user } = await requireUser();
  await ensureAlbum(albumId);
  const clean = note.trim().slice(0, 500);
  let sent = 0;
  for (const id of [...new Set(to)].filter((t) => t !== user.id).slice(0, 30)) {
    const { error } = await supabase.from("suggestions").insert({ album_id: albumId, from_user: user.id, to_user: id, note: clean });
    if (!error) sent++;
    else if (error.code !== "23505") return { error: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, sent };
}

/** Accept a suggestion onto your saved list, or skip it. */
export async function respondSuggestion(id: string, albumId: string, status: "saved" | "dismissed") {
  const { supabase, user } = await requireUser();
  await supabase.from("suggestions").update({ status }).eq("id", id).eq("to_user", user.id);
  if (status === "saved") await supabase.from("listen_list").upsert({ user_id: user.id, album_id: albumId, kind: "listen" }, { onConflict: "user_id,album_id,kind", ignoreDuplicates: true });
  revalidatePath("/", "layout");
}

export async function deleteComment(id: string, logId: string) {
  const { supabase, user } = await requireUser();
  await supabase.from("log_comments").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath(`/review/${logId}`);
}

/** Curate a friend (add them to the people whose taste you follow closely), or stop. */
export async function toggleCurate(personId: string, curating: boolean) {
  const { supabase, user } = await requireUser();
  if (personId === user.id) return;
  if (curating) await supabase.from("curations").delete().eq("curator", user.id).eq("person", personId);
  else await supabase.from("curations").upsert({ curator: user.id, person: personId }, { onConflict: "curator,person", ignoreDuplicates: true });
  revalidatePath("/", "layout");
}

// ---------- Adding records that aren't in the catalogue ----------

export async function readLink(url: string): Promise<{ preview?: LinkPreview; error?: string }> {
  await requireUser();
  const preview = await previewLink(url);
  return preview ? { preview } : { error: "Couldn't read that link. Fill it in below instead." };
}

export type Match = { id: string; title: string; artist: string; year: number | null; artwork_url: string | null; where: "curated" | "apple" | "rare" };

/** Anything that looks like the record being added, so it isn't added twice. */
export async function findMatches(title: string, artist: string): Promise<Match[]> {
  const { supabase } = await requireUser();
  if (title.trim().length < 2) return [];
  const key = normKey(artist, title);
  const term = `${artist} ${title}`.trim();
  const [{ data: ours }, apple, rare] = await Promise.all([
    supabase.from("albums").select("id, title, artist, year, artwork_url").eq("norm_key", key).limit(5),
    searchApple(term).catch(() => ({ albums: [] as never[] })),
    searchRare(term).catch(() => []),
  ]);
  const seen = new Set<string>();
  const out: Match[] = [];
  const push = (m: Match) => {
    if (seen.has(m.id)) return;
    seen.add(m.id);
    out.push(m);
  };
  for (const a of ours ?? []) push({ ...a, where: "curated" });
  const close = (a: { title: string; artist: string }) => {
    const k = normKey(a.artist, a.title);
    const [ka, kt] = k.split("|");
    const [qa, qt] = key.split("|");
    return k === key || (kt === qt && (!qa || ka.includes(qa) || qa.includes(ka))) || (ka === qa && (kt.startsWith(qt) || qt.startsWith(kt)) && qt.length > 3);
  };
  for (const a of apple.albums.filter(close).slice(0, 3)) push({ id: a.id, title: a.title, artist: a.artist, year: a.year, artwork_url: a.artwork_url, where: "apple" });
  for (const a of rare.filter(close).slice(0, 3)) push({ id: a.id, title: a.title, artist: a.artist, year: a.year, artwork_url: a.artwork_url, where: "rare" });
  return out.slice(0, 5);
}

export type NewAlbum = {
  title: string;
  artist: string;
  year: number | null;
  kind: "LP" | "EP" | "Mixtape" | "Live" | "Unreleased";
  artwork_url: string | null;
  source: string;
  source_url: string | null;
};

/** Copy a cover into curated's own storage, so it can't vanish with the page it came from. */
async function keepCover(supabase: Awaited<ReturnType<typeof createClient>>, url: string, id: string) {
  const ours = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/covers/`;
  if (url.startsWith(ours)) return url;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/image\/(jpeg|png|webp)/.test(type)) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 5_000_000) return null;
    const path = `${id}.${type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg"}`;
    const { error } = await supabase.storage.from("covers").upload(path, buf, { contentType: type, upsert: true });
    return error ? null : supabase.storage.from("covers").getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

export async function createAlbum(input: NewAlbum) {
  const { supabase, user } = await requireUser();
  const title = input.title.trim().slice(0, 200);
  const artist = input.artist.trim().slice(0, 200);
  if (!title || !artist) return { error: "An album needs a title and an artist." };
  const key = normKey(artist, title);
  // Same record already here? Use it.
  const { data: dup } = await supabase.from("albums").select("id").eq("norm_key", key).limit(1).maybeSingle();
  if (dup) return { id: dup.id as string, existed: true };

  const id = `c_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const [artwork, artistId] = await Promise.all([
    input.artwork_url ? keepCover(supabase, input.artwork_url, id) : Promise.resolve(null),
    findArtistId(artist),
  ]);
  const { error } = await supabase.from("albums").insert({
    id,
    title,
    artist,
    artist_id: artistId,
    year: input.year && input.year > 1900 && input.year < 2100 ? input.year : null,
    artwork_url: artwork,
    track_count: null,
    kind: input.kind,
    genre: null,
    spotify_url: "",
    source: "curator",
    source_url: input.source_url,
    added_by: user.id,
    norm_key: key,
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { id, existed: false };
}

export async function flagDuplicate(albumId: string, note: string) {
  const { supabase, user } = await requireUser();
  await supabase.from("album_flags").insert({ album_id: albumId, user_id: user.id, note: note.trim().slice(0, 300) });
  return { ok: true };
}

/** Save a MusicBrainz record someone picked in rare search (looked up in their browser). */
export async function addRare(a: { id: string; title: string; artist: string; year: number | null; kind: string; artwork_url: string | null; source_url?: string | null }) {
  const { supabase } = await requireUser();
  if (!/^mb_[0-9a-f-]{36}$/.test(a.id)) return { error: "Not a MusicBrainz record." };
  const { data: existing } = await supabase.from("albums").select("id").eq("id", a.id).maybeSingle();
  if (existing) return { id: a.id };
  const key = normKey(a.artist, a.title);
  const { data: dup } = await supabase.from("albums").select("id").eq("norm_key", key).limit(1).maybeSingle();
  if (dup) return { id: dup.id as string };
  const mbid = a.id.slice(3);
  const row = {
    id: a.id,
    title: String(a.title).slice(0, 200),
    artist: String(a.artist).slice(0, 200),
    artist_id: await findArtistId(a.artist),
    year: a.year && a.year > 1900 && a.year < 2100 ? a.year : null,
    artwork_url: `https://coverartarchive.org/release-group/${mbid}/front-500`,
    track_count: null,
    kind: ["LP", "EP", "Mixtape", "Live"].includes(a.kind) ? a.kind : "LP",
    genre: null,
    spotify_url: "",
    source: "musicbrainz",
    source_url: `https://musicbrainz.org/release-group/${mbid}`,
    norm_key: key,
  };
  const { error } = await supabase.from("albums").insert(row);
  if (error) return { error: error.message };
  return { id: a.id };
}

// ---------- Safety ----------

export async function setBlock(personId: string, block: boolean) {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("set_block", { target: personId, on_off: block });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export type ReportReason = "spam" | "harassment" | "inappropriate" | "impersonation" | "other";

export async function report(input: { targetUser?: string | null; logId?: string | null; commentId?: string | null; reason: ReportReason; note: string }) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("reports").insert({
    reporter: user.id,
    target_user: input.targetUser ?? null,
    log_id: input.logId ?? null,
    comment_id: input.commentId ?? null,
    reason: input.reason,
    note: input.note.trim().slice(0, 1000),
  });
  return error ? { error: error.message } : { ok: true };
}

/** Delete your account and everything you've posted. There's no undo. */
export async function deleteAccount(confirm: string) {
  const { supabase } = await requireUser();
  if (confirm.trim().toLowerCase() !== "delete") return { error: 'Type "delete" to confirm.' };
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: error.message };
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}

// ---------- Invites: members propose, the admin decides ----------

export async function proposeInvite(name: string, email: string, note: string) {
  const { supabase } = await requireUser();
  if (!name.trim()) return { error: "Add their name so others know who it is." };
  if (!note.trim()) return { error: "Add a reason so curators know why to back them." };
  const { data, error } = await supabase.rpc("propose_invite", { p_name: name.slice(0, 80), p_email: email, p_note: note.slice(0, 300) });
  if (error) return { error: error.message };
  const messages: Record<string, string> = {
    bad_email: "That doesn't look like an email.",
    already_in: "They're already on curated's invite list.",
    already_proposed: "Someone's already proposed them. Find them below and upvote.",
    not_member: "Only curators can propose people.",
  };
  if (data !== "ok") return { error: messages[data as string] ?? "Couldn't propose them." };
  revalidatePath("/invite");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function voteInvite(proposalId: string, voted: boolean) {
  const { supabase, user } = await requireUser();
  if (voted) await supabase.from("invite_votes").delete().eq("proposal_id", proposalId).eq("user_id", user.id);
  else await supabase.from("invite_votes").insert({ proposal_id: proposalId, user_id: user.id });
  revalidatePath("/invite");
}

export async function decideInvite(proposalId: string, approve: boolean) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("decide_invite", { p_id: proposalId, approve });
  if (error || data !== "ok") return { error: error?.message ?? "Only the admin can do that." };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Private settings: birth year (for "you were 27" filters, never shown to others) and whether to stamp your city on ratings. */
export async function saveSettings(input: { birthYear: number | null; stampPlace: boolean }) {
  const { supabase, user } = await requireUser();
  const year = input.birthYear && input.birthYear >= 1900 && input.birthYear <= new Date().getFullYear() ? input.birthYear : null;
  const { error } = await supabase
    .from("private_settings")
    .upsert({ user_id: user.id, birth_year: year, stamp_place: input.stampPlace, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** React to a reply in a thread (or take your reaction back). */
export async function toggleCommentReaction(commentId: string, emoji: string, on: boolean) {
  const { supabase, user } = await requireUser();
  if (!(EMOJIS as readonly string[]).includes(emoji)) return;
  if (on) await supabase.from("comment_reactions").delete().eq("comment_id", commentId).eq("user_id", user.id).eq("emoji", emoji);
  else await supabase.from("comment_reactions").insert({ comment_id: commentId, user_id: user.id, emoji });
}

/** An album's track list, for picking favourite tracks. Apple albums only; others type their own. */
export async function albumTracks(albumId: string): Promise<string[]> {
  await requireUser();
  if (!/^\d+$/.test(albumId)) return [];
  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${albumId}&entity=song&limit=200&country=GB`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { results: { wrapperType?: string; kind?: string; trackName?: string; trackNumber?: number; discNumber?: number }[] };
    return json.results
      .filter((r) => r.wrapperType === "track" && r.trackName)
      .sort((a, b) => (a.discNumber ?? 1) - (b.discNumber ?? 1) || (a.trackNumber ?? 0) - (b.trackNumber ?? 0))
      .map((r) => r.trackName!);
  } catch {
    return [];
  }
}

/** Liner notes for an album: the saved copy, or a first look-up. Null means "try again later". */
export async function loadNotes(albumId: string): Promise<Notes | null> {
  const { supabase } = await requireUser();
  const saved = await savedNotes(supabase, albumId);
  if (saved) return saved;
  const { data: album } = await supabase.from("albums").select("id, title, artist").eq("id", albumId).maybeSingle();
  if (!album) return null;
  try {
    return await fetchAndSaveNotes(supabase, album);
  } catch {
    return null;
  }
}

export type ShelfVoice = {
  id: string;
  rating: number | null;
  score: number | null;
  review: string;
  top_tracks: string[];
  profiles: { username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; };
};

/** What everyone else said about a record pulled off a shelf. */
export async function shelfVoices(albumId: string, exceptUserId: string): Promise<ShelfVoice[]> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("logs")
    .select("id, rating, score, review, top_tracks, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip)")
    .eq("album_id", albumId)
    .neq("user_id", exceptUserId)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []) as unknown as ShelfVoice[];
}
