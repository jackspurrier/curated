import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { Album } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { UpNextRow } from "./UpNextRow";
import { SuggestionCard, type SuggestionRow } from "./SuggestionCard";

export const dynamic = "force-dynamic";

export default async function UpNext() {
  const { supabase, profile } = await getMe();
  const [{ data: mine }, { data: friends }, { data: suggested }] = await Promise.all([
    supabase.from("listen_list").select("added_at, albums(*)").eq("user_id", profile!.id).order("added_at", { ascending: false }),
    supabase
      .from("listen_list")
      .select("added_at, album_id, albums(*), profiles!listen_list_user_id_fkey(display_name)")
      .neq("user_id", profile!.id)
      .order("added_at", { ascending: false })
      .limit(40),
    supabase
      .from("suggestions")
      .select("id, note, created_at, album_id, albums(*), profiles!suggestions_from_user_fkey(display_name, hue, username)")
      .eq("to_user", profile!.id)
      .eq("status", "new")
      .order("created_at", { ascending: false }),
  ]);
  const suggestions = (suggested ?? []) as unknown as SuggestionRow[];
  const list = ((mine ?? []) as unknown as { albums: Album }[]).map((r) => r.albums);
  const mineIds = new Set(list.map((a) => a.id));
  const seen = new Set<string>();
  const friendPicks = ((friends ?? []) as unknown as { album_id: string; albums: Album; profiles: { display_name: string } }[]).filter(
    (r) => !mineIds.has(r.album_id) && !seen.has(r.album_id) && seen.add(r.album_id)
  );

  return (
    <main>
      <header className="safe-top px-5 pt-4">
        <h1 className="font-display text-[34px] leading-tight">saved for later</h1>
        <p className="text-sm text-mute">Albums you&apos;ve bookmarked to play. Rate one and it drops off the list.</p>
      </header>

      {suggestions.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-3 px-5 text-sm text-mute">suggested to you</h2>
          {suggestions.map((x) => (
            <SuggestionCard key={x.id} s={x} />
          ))}
        </section>
      )}

      {suggestions.length > 0 && list.length > 0 && <h2 className="mt-6 px-5 text-sm text-mute">your list</h2>}
      {list.length === 0 ? (
        <div className="mx-5 mt-5 rounded-3xl bg-panel p-6 text-center">
          <p className="text-paper/85">Nothing saved yet. Tap the bookmark on any album to save it for later.</p>
          <Link href="/search" className="mt-4 inline-block rounded-full bg-gold px-5 py-3 font-semibold text-ink">
            Find albums
          </Link>
        </div>
      ) : (
        <div className="mt-3">
          {list.map((a) => (
            <UpNextRow key={a.id} album={a} />
          ))}
        </div>
      )}

      {friendPicks.length > 0 && (
        <section className="mt-8">
          <h2 className="px-5 text-sm font-semibold text-mute">on curators&apos; lists</h2>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-5 pb-2">
            {friendPicks.map((r) => (
              <Link key={r.album_id} href={`/album/${r.album_id}`} className="w-[120px] shrink-0">
                <Cover album={r.albums} className="shadow-lg" thumb />
                <p className="mt-2 truncate text-sm font-semibold">{r.albums.title}</p>
                <p className="truncate text-xs text-mute">saved by {r.profiles.display_name}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
