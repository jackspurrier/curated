import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { Album } from "@/lib/types";
import { PageHead } from "@/components/PageHead";
import { Cover } from "@/components/Cover";
import { HOLES, holeUrl } from "@/lib/hole";

export const dynamic = "force-dynamic";

type Row = { album_id: string; summary: string | null; facts: { label: string; values: string[] }[]; albums: Album };

export default async function Hole({ searchParams }: { searchParams: Promise<{ k?: string; v?: string }> }) {
  const { k = "", v = "" } = await searchParams;
  const { supabase } = await getMe();
  const intro = HOLES[k];
  const { data } = intro && v
    ? await supabase.from("album_notes").select("album_id, summary, facts, albums(*)").filter("facts", "cs", JSON.stringify([{ label: k, values: [v.slice(0, 80)] }])).limit(60)
    : { data: [] };
  const rows = ((data ?? []) as unknown as Row[]).sort((a, b) => (a.albums.year ?? 0) - (b.albums.year ?? 0));
  // Where these records lead: the other people, places and labels they share.
  const next = new Map<string, { k: string; v: string; n: number }>();
  for (const r of rows)
    for (const f of r.facts)
      if (HOLES[f.label]) for (const x of f.values) if (!(f.label === k && x === v)) next.set(f.label + x, { k: f.label, v: x, n: (next.get(f.label + x)?.n ?? 0) + 1 });
  const doors = [...next.values()].sort((a, b) => b.n - a.n || a.v.localeCompare(b.v)).slice(0, 14);
  return (
    <main className="pb-6">
      <PageHead title={v || "rabbit hole"}>{intro ? `${intro} ${rows.length} ${rows.length === 1 ? "record" : "records"} on curated, oldest first.` : "Tap a producer, studio, label or genre in any liner notes to fall in."}</PageHead>
      <ul className="mt-5 space-y-2.5 px-4">
        {rows.map((r) => (
          <li key={r.album_id}>
            <Link href={`/album/${r.album_id}`} className="flex gap-3.5 rounded-3xl bg-panel p-3.5">
              <Cover album={r.albums} className="w-[84px] shrink-0 self-start" thumb />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.albums.title}</span>
                <span className="block truncate text-sm text-mute">
                  {r.albums.artist}
                  {r.albums.year ? ` · ${r.albums.year}` : ""}
                </span>
                {r.summary && <span className="mt-1 line-clamp-2 text-sm leading-snug text-paper/80">{r.summary}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {doors.length > 0 && (
        <section className="mt-8 px-5">
          <h2 className="font-display text-[22px]">keep digging</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {doors.map((d) => (
              <Link key={d.k + d.v} href={holeUrl(d.k, d.v)} className="flex min-h-11 items-center rounded-full border border-line px-4 text-sm">
                {d.v}
              </Link>
            ))}
          </div>
          <p className="mt-4 text-xs text-mute">Notes are shortened from Wikipedia, CC BY-SA 4.0. Each album page links its article.</p>
        </section>
      )}
    </main>
  );
}
