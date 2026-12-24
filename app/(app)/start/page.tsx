import { getMe } from "@/lib/supabase/server";
import type { Album } from "@/lib/types";
import { Start } from "./Start";

export const dynamic = "force-dynamic";

export default async function StartPage() {
  const { supabase, profile } = await getMe();
  const [{ data }, { data: mine }] = await Promise.all([
    supabase.from("logs").select("album_id, albums(*)").neq("user_id", profile!.id).gte("rating", 4).order("score", { ascending: false }).limit(60),
    supabase.from("logs").select("album_id").eq("user_id", profile!.id),
  ]);
  const have = (mine ?? []).map((m) => m.album_id as string);
  const crew = [...new Map(((data ?? []) as unknown as { album_id: string; albums: Album }[]).filter((r) => !have.includes(r.album_id)).map((r) => [r.album_id, r.albums])).values()].slice(0, 12);
  return <Start crew={crew} have={have} username={profile!.username} />;
}
