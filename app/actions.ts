"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { lookupAlbum } from "@/lib/itunes";
import { findSpotifyUrl } from "@/lib/spotify";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

/** Make sure an album is in the shared cache. Returns the album row. */
export async function ensureAlbum(id: string) {
  const supabase = await createClient();
  const { data: existing } = await supabase.from("albums").select("*").eq("id", id).maybeSingle();
  if (existing) {
    const patch: Record<string, string> = {};
    if (!existing.spotify_url) {
      const url = await findSpotifyUrl(existing);
      if (url) patch.spotify_url = url;
    }
    if (!existing.artist_id) {
      const fresh = await lookupAlbum(id);
      if (fresh?.artist_id) patch.artist_id = fresh.artist_id;
    }
    if (Object.keys(patch).length) {
      await supabase.from("albums").update(patch).eq("id", id);
      Object.assign(existing, patch);
    }
    return existing;
  }
  const album = await lookupAlbum(id);
  if (!album) return null;
  const spotify_url = await findSpotifyUrl(album);
  const row = { ...album, spotify_url };
  await supabase.from("albums").upsert(row);
  return row;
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
  const { error } = input.id
    ? await supabase.from("logs").update(row).eq("id", input.id).eq("user_id", user.id)
    : await supabase.from("logs").insert(row);
  if (error) return { error: error.message };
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

export async function toggleLike(logId: string, liked: boolean) {
  const { supabase, user } = await requireUser();
  if (liked) await supabase.from("log_likes").delete().eq("log_id", logId).eq("user_id", user.id);
  else await supabase.from("log_likes").insert({ log_id: logId, user_id: user.id });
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
  await supabase.from("profiles").update({ top4: albumIds.slice(0, 4) }).eq("id", user.id);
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
    .select("*, profiles(username, display_name, hue)")
    .single();
  if (error) return { error: error.message };
  revalidatePath(`/review/${logId}`);
  revalidatePath("/");
  return { ok: true, comment: data };
}

export async function deleteComment(id: string, logId: string) {
  const { supabase, user } = await requireUser();
  await supabase.from("log_comments").delete().eq("id", id).eq("user_id", user.id);
  revalidatePath(`/review/${logId}`);
}
