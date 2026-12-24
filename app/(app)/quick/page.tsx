import { getMe } from "@/lib/supabase/server";
import type { Album } from "@/lib/types";
import { Deck } from "./Deck";

export const dynamic = "force-dynamic";

export default async function Quick() {
  const { supabase, profile } = await getMe();
  const [{ data: crew }, { data: mine }, { data: near }] = await Promise.all([
    supabase.from("logs").select("album_id, albums(*), profiles!logs_user_id_fkey(display_name)").neq("user_id", profile!.id).order("created_at", { ascending: false }).limit(200),
    supabase.from("logs").select("album_id").eq("user_id", profile!.id),
    supabase.from("similar_artists").select("albums").limit(40),
  ]);
  const have = new Set((mine ?? []).map((m) => m.album_id as string));
  const cards = new Map<string, Album & { by?: string }>();
  for (const r of (crew ?? []) as unknown as { album_id: string; albums: Album; profiles: { display_name: string } }[])
    if (!have.has(r.album_id) && !cards.has(r.album_id)) cards.set(r.album_id, { ...r.albums, by: r.profiles.display_name.split(" ")[0] });
  for (const n of (near ?? []) as { albums: Album[] }[]) for (const a of n.albums) if (!have.has(a.id) && !cards.has(a.id)) cards.set(a.id, a);
  return <Deck first={[...cards.values()].slice(0, 80)} have={[...have]} username={profile!.username} />;
}
