import { getMe } from "@/lib/supabase/server";
import { ensureAlbum } from "@/app/actions";
import type { MiniAlbum } from "@/lib/rounds";
import { PageHead } from "@/components/PageHead";
import { NewClash } from "./NewClash";

export const dynamic = "force-dynamic";

export default async function NewClashPage({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const { a, b } = await searchParams;
  const { supabase, profile } = await getMe();
  const [{ data }, first, second] = await Promise.all([
    supabase.from("logs").select("albums(id, title, artist, artwork_url, year)").eq("user_id", profile!.id).order("score", { ascending: false, nullsFirst: false }).limit(200),
    a ? ensureAlbum(a) : null,
    b && b !== a ? ensureAlbum(b) : null,
  ]);
  const mine = [...new Map(((data ?? []) as unknown as { albums: MiniAlbum }[]).map((r) => [r.albums.id, r.albums])).values()];
  return (
    <main className="pb-6">
      <PageHead title="start a clash">Pick two records, then vote. Other curators vote too, and say if they agree with you.</PageHead>
      <NewClash first={[first, second].filter(Boolean) as MiniAlbum[]} mine={mine} />
    </main>
  );
}
