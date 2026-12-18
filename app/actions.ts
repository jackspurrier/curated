"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { lookupAlbum } from "@/lib/itunes";
import { findSpotifyUrl } from "@/lib/spotify";
import { EMOJIS } from "@/lib/emoji";

async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub as string | undefined;
  if (!id) redirect("/login");
  return { supabase, user: { id } };
}

/**
 * Make sure an album is in the shared cache. Returns the album row.
 * Slow extras (the Spotify link, the artist id) are filled in after the page has been sent.
 */
export async function ensureAlbum(id: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("albums").select("*").eq("id", id).maybeSingle();
  if (existing) {
    if (existing.spotify_url == null || !existing.artist_id) after(() => backfillAlbum(supabase, existing));
    return existing;
  }
  const album = await lookupAlbum(id);
  if (!album) return null;
  const row = { ...album, spotify_url: null };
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
  if (a.spotify_url == null) {
    // "" means "looked, found nothing": the page then uses a Spotify search, and we don't look again.
    patch.spotify_url = (await findSpotifyUrl(a)) ?? "";
  }
  if (!a.artist_id) {
    const fresh = await lookupAlbum(a.id);
    if (fresh?.artist_id) patch.artist_id = fresh.artist_id;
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
  };
  const { data: saved, error } = input.id
    ? await supabase.from("logs").update(row).eq("id", input.id).eq("user_id", user.id).select("id").single()
    : await supabase.from("logs").insert(row).select("id").single();
  if (error) return { error: error.message };
  await syncMentions(supabase, user.id, saved.id, null, row.review);
  // Logging an album takes it off your listen list.
  await supabase.from("listen_list").delete().eq("user_id", user.id).eq("album_id", input.albumId);
  revalidatePath("/", "layout");
  return { ok: true };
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

export async function toggleListen(albumId: string, onList: boolean) {
  const { supabase, user } = await requireUser();
  if (onList) {
    await supabase.from("listen_list").delete().eq("user_id", user.id).eq("album_id", albumId);
  } else {
    await ensureAlbum(albumId);
    await supabase.from("listen_list").insert({ user_id: user.id, album_id: albumId });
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
    .select("*, profiles!log_comments_user_id_fkey(username, display_name, hue)")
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
  if (rows.length) await supabase.from("mentions").insert(rows);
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
  if (status === "saved") await supabase.from("listen_list").upsert({ user_id: user.id, album_id: albumId }, { onConflict: "user_id,album_id", ignoreDuplicates: true });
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
