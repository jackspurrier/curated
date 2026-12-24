import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import type { Album } from "@/lib/types";
import { goesFor, label, theme, THEMES, themesOf } from "@/lib/themes";
import { PageHead } from "@/components/PageHead";
import { Avatar } from "@/components/Avatar";
import { Cover } from "@/components/Cover";

export const dynamic = "force-dynamic";

type Row = { user_id: string; album_id: string; rating: number | null; score: number | null; review: string; tags: string[]; albums: Album; profiles: { username: string; display_name: string; hue: number } };

/** Every record the crew has marked with one theme, and who goes for it. */
export default async function ThemePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const th = theme(id);
  if (!th) notFound();
  const { supabase } = await getMe();
  const { data } = await supabase
    .from("logs")
    .select("user_id, album_id, rating, score, review, tags, albums(id, title, artist, artwork_url, year), profiles!logs_user_id_fkey(username, display_name, hue)")
    .order("listened_on", { ascending: false })
    .limit(1500);
  const rows = (data ?? []) as unknown as Row[];
  const records = new Map<string, { album: Album; who: Set<string>; weight: number }>();
  const byPerson = new Map<string, Row[]>();
  const near = new Map<string, number>();
  for (const r of rows) {
    byPerson.set(r.user_id, [...(byPerson.get(r.user_id) ?? []), r]);
    const said = themesOf(r);
    const w = said.get(id);
    if (!w || (r.rating != null && Number(r.rating) < 3)) continue;
    const x = records.get(r.album_id) ?? { album: r.albums, who: new Set<string>(), weight: 0 };
    x.who.add(r.profiles.display_name.split(" ")[0]);
    x.weight += w * Number(r.score ?? r.rating ?? 3);
    records.set(r.album_id, x);
    for (const o of said.keys()) if (o !== id) near.set(o, (near.get(o) ?? 0) + 1);
  }
  const list = [...records.values()].sort((a, b) => b.weight - a.weight).slice(0, 60);
  const people = [...byPerson.values()].filter((l) => goesFor(l, 8).some((g) => g.id === id)).map((l) => l[0].profiles);
  const next = [...near].sort((a, b) => b[1] - a[1]).map(([x]) => x);
  const doors = (next.length ? next : THEMES.filter((x) => x.family === th.family && x.id !== id).map((x) => x.id)).slice(0, 8);
  return (
    <main className="pb-6">
      <PageHead title={th.label}>
        {list.length ? `${list.length} ${list.length === 1 ? "record" : "records"} the crew marked for this.` : "No one's marked a record for this yet. Tap it when you next rate one."}
      </PageHead>
      {people.length > 0 && (
        <section className="mt-5 px-5">
          <p className="text-sm text-mute">who goes for it</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {people.map((p) => (
              <Link key={p.username} href={`/u/${p.username}`} className="flex h-10 items-center gap-1.5 rounded-full bg-panel pl-1 pr-3.5 text-[15px]">
                <Avatar name={p.display_name} hue={p.hue} size={30} />
                {p.display_name.split(" ")[0]}
              </Link>
            ))}
          </div>
        </section>
      )}
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5 px-5">
        {list.map((r) => (
          <li key={r.album.id} className="min-w-0">
            <Link href={`/album/${r.album.id}`}>
              <Cover album={r.album} className="shadow-lg" />
              <span className="mt-2 block truncate text-[15px] font-medium">{r.album.title}</span>
              <span className="block truncate text-sm text-mute">{r.album.artist}</span>
              <span className="block truncate text-sm text-mute">says {[...r.who].slice(0, 3).join(", ")}</span>
            </Link>
          </li>
        ))}
      </ul>
      {doors.length > 0 && (
        <section className="mt-8 px-5">
          <h2 className="font-display text-[22px]">{next.length ? "often goes with" : "try"}</h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {doors.map((d) => (
              <Link key={d} href={`/theme/${d}`} className="flex h-11 items-center rounded-full border border-line px-4 text-sm">
                {label(d)}
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
