import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import { PageHead } from "@/components/PageHead";
import { Avatar } from "@/components/Avatar";
import { Stars } from "@/components/Stars";
import { GigButton } from "@/components/GigSheet";
import { nice, today as london } from "@/lib/week";
import { Listings } from "./Listings";

export const dynamic = "force-dynamic";

type Person = { user_id: string; status: "want" | "going" | "went"; rating: number | null; profiles: { display_name: string; hue: number } };
type Gig = { id: string; artist: string; venue: string; city: string; on_date: string; source_id: string | null; gig_people: Person[] };

export default async function Gigs({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const { add } = await searchParams;
  const { supabase, profile } = await getMe();
  const today = london();
  const sel = "id, artist, venue, city, on_date, source_id, gig_people(user_id, status, rating, profiles!gig_people_user_id_fkey(display_name, hue))";
  const [{ data: up }, { data: gone }, { data: tags }] = await Promise.all([
    supabase.from("gigs").select(sel).gte("on_date", today).order("on_date").limit(60),
    supabase.from("gigs").select(sel).lt("on_date", today).order("on_date", { ascending: false }).limit(60),
    supabase.from("gig_people").select("gig_id, profiles!gig_people_user_id_fkey(display_name), gigs(artist, on_date, gig_people(user_id))").contains("with_users", [profile!.id]).limit(50),
  ]);
  // Nights someone's tagged you in that you haven't added yourself.
  const waiting = [...new Map(((tags ?? []) as unknown as { gig_id: string; profiles: { display_name: string }; gigs: { artist: string; on_date: string; gig_people: { user_id: string }[] } }[]).map((t) => [t.gig_id, t])).values()].filter(
    (t) => !t.gigs.gig_people.some((p) => p.user_id === profile!.id)
  );
  const live = (x: unknown) => ((x ?? []) as Gig[]).filter((g) => g.gig_people.length);
  const [next, been] = [live(up), live(gone)];
  const row = (g: Gig, past: boolean) => {
    const scores = g.gig_people.filter((p) => p.rating != null).map((p) => Number(p.rating));
    return (
      <li key={g.id}>
        <Link href={`/gigs/${g.id}`} className="flex items-center gap-4 px-5 py-3">
          <span className="w-11 shrink-0 text-center">
            <span className="block font-display text-[24px] leading-none tabular-nums">{nice(g.on_date, { day: "numeric" })}</span>
            <span className="text-xs text-mute">{nice(g.on_date, { month: "short" })}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{g.artist}</span>
            <span className="block truncate text-sm text-mute">{[g.venue, g.city].filter(Boolean).join(", ")}</span>
            {past && scores.length > 0 && <Stars value={Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 2) / 2} size={13} />}
          </span>
          <span className="flex -space-x-2">
            {g.gig_people.slice(0, 4).map((p) => (
              <span key={p.user_id} className="rounded-full ring-2 ring-ink">
                <Avatar name={p.profiles.display_name} hue={p.profiles.hue} size={28} />
              </span>
            ))}
          </span>
        </Link>
      </li>
    );
  };
  return (
    <main className="pb-6">
      <PageHead title="gigs">Who&apos;s going out, and how it was.</PageHead>
      <div className="mt-4 px-5">
        <GigButton label="Add a gig" startOpen={!!add} artist={add?.slice(0, 120)} today={today} meId={profile!.id} className="h-14 w-full rounded-full bg-paper font-medium text-ink" />
      </div>
      {waiting.length > 0 && (
        <ul className="mt-4 space-y-2 px-5">
          {waiting.map((t) => (
            <li key={t.gig_id}>
              <Link href={`/gigs/${t.gig_id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-panel px-4 py-3.5 text-[15px]">
                <span>
                  {t.profiles.display_name.split(" ")[0]} says you {t.gigs.on_date <= today ? "were at" : "are going to"} <b className="font-medium">{t.gigs.artist}</b>
                </span>
                <span aria-hidden>→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <section className="mt-7">
        <h2 className="px-5 font-display text-[22px]">coming up</h2>
        {next.length ? <ul className="mt-1 divide-y divide-line">{next.map((g) => row(g, false))}</ul> : <p className="px-5 text-sm text-mute">No one&apos;s got anything in the diary. Be first.</p>}
      </section>
      <Listings today={today} meId={profile!.id} known={next.map((g) => g.source_id).filter(Boolean) as string[]} />
      <section className="mt-8">
        <h2 className="px-5 font-display text-[22px]">been and gone</h2>
        {been.length ? <ul className="mt-1 divide-y divide-line">{been.map((g) => row(g, true))}</ul> : <p className="px-5 text-sm text-mute">Add the last gig you went to. Old ones count.</p>}
      </section>
    </main>
  );
}
