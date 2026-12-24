import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import { PageHead } from "@/components/PageHead";
import { Avatar } from "@/components/Avatar";
import { Cover } from "@/components/Cover";
import { OG } from "@/components/OG";
import { Stars } from "@/components/Stars";
import { GigButton, type MyGig } from "@/components/GigSheet";
import { RichText } from "@/components/Mentions";
import { nice, today as london } from "@/lib/week";

export const dynamic = "force-dynamic";

type Row = MyGig & { user_id: string; profiles: { username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; } };

export default async function GigPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, profile } = await getMe();
  const [{ data: g }, { data: p }, { data: everyone }] = await Promise.all([
    supabase.from("gigs").select("id, artist, venue, city, on_date, url").eq("id", id).maybeSingle(),
    supabase.from("gig_people").select("user_id, status, rating, review, best_song, with_users, with_names, profiles!gig_people_user_id_fkey(username, display_name, hue, og, resident, vip)").eq("gig_id", id).order("updated_at"),
    supabase.from("profiles").select("id, display_name"),
  ]);
  if (!g) notFound();
  const { data: recs } = await supabase.from("albums").select("id, title, artwork_url, year").ilike("artist", g.artist.replace(/[%_\\]/g, "\\$&")).order("year", { ascending: false }).limit(12);
  const rows = (p ?? []) as unknown as Row[];
  const today = london();
  const past = g.on_date <= today;
  const mine = rows.find((r) => r.user_id === profile!.id) ?? null;
  const taggedBy = mine ? [] : rows.filter((r) => r.with_users.includes(profile!.id));
  const name = new Map((everyone ?? []).map((x) => [x.id as string, (x.display_name as string).split(" ")[0]]));
  return (
    <main className="pb-6">
      <PageHead title={g.artist}>
        {[g.venue, g.city].filter(Boolean).join(", ")} · {nice(g.on_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </PageHead>
      {taggedBy.length > 0 && (
        <p className="mx-5 mt-4 rounded-2xl bg-panel px-4 py-3 text-[15px]">
          {taggedBy.map((r) => r.profiles.display_name.split(" ")[0]).join(" and ")} {past ? "says you were there. Add your side of the night." : "says you're coming. Are you in?"}
        </p>
      )}
      <div className="mt-5 flex gap-2 px-5">
        <GigButton
          label={mine ? (past ? (mine.status === "went" ? "Edit my night" : "How was it?") : "Change my plans") : past ? "I was there" : "I'm in"}
          gig={g}
          mine={mine}
          tagged={taggedBy.map((r) => r.user_id)}
          today={today}
          meId={profile!.id}
          className="h-14 flex-1 rounded-full bg-paper font-medium text-ink"
        />
        {!past && g.url && (
          <a href={g.url} target="_blank" rel="noreferrer" className="flex h-14 items-center rounded-full border border-paper/25 px-6">
            Tickets
          </a>
        )}
      </div>
      <ul className="mt-6 space-y-2.5 px-4">
        {rows.map((r) => {
          const crew = [...r.with_users.map((u) => name.get(u)).filter(Boolean), ...r.with_names];
          return (
            <li key={r.user_id} className="rounded-3xl bg-panel p-4">
              <div className="flex items-center gap-2.5">
                <Avatar name={r.profiles.display_name} hue={r.profiles.hue} size={34} />
                <p className="min-w-0 flex-1 text-[15px] leading-tight">
                  <Link href={`/u/${r.profiles.username}`} className="font-medium">
                    {r.profiles.display_name}
                  </Link>
                  <OG on={r.profiles.og} resident={r.profiles.resident} vip={r.profiles.vip} />
                  <span className="block text-sm text-mute">
                    {r.status === "went" ? "was there" : r.status === "going" ? (past ? "had a ticket" : "is going") : "is up for it"}
                    {crew.length > 0 && ` with ${crew.join(", ")}`}
                  </span>
                </p>
                <Stars value={r.rating ? Number(r.rating) : null} size={15} />
              </div>
              {r.review && <p className="mt-3 whitespace-pre-line text-[15px] leading-snug"><RichText text={r.review} /></p>}
              {r.best_song && <p className="mt-2 text-sm text-mute">best of the night: <span className="text-paper">{r.best_song}</span></p>}
            </li>
          );
        })}
      </ul>
      {(recs ?? []).length > 0 && (
        <section className="mt-8">
          <h2 className="px-5 text-sm text-mute">{past ? "keep it going" : "get to know the set"}</h2>
          <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto px-5">
            {recs!.map((a) => (
              <Link key={a.id} href={`/album/${a.id}`} className="w-[120px] shrink-0">
                <Cover album={a} thumb />
                <span className="mt-1 block truncate text-sm">{a.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
