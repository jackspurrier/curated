import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import { CLASH_SELECT, currentRounds, type Clash } from "@/lib/rounds";
import { PageHead } from "@/components/PageHead";
import { Cover } from "@/components/Cover";
import { nice } from "@/lib/week";

export const dynamic = "force-dynamic";

type Row = Clash & { clash_votes: { user_id: string; pick: "a" | "b" }[] };

export default async function ClashList() {
  const { supabase, profile } = await getMe();
  await currentRounds(supabase);
  const { data } = await supabase.from("clashes").select(`${CLASH_SELECT}, clash_votes(user_id, pick)`).order("created_at", { ascending: false }).limit(60);
  const rows = (data ?? []) as unknown as Row[];
  const now = new Date().toISOString();
  const open = rows.filter((r) => r.ends_at > now);
  const crew = open.filter((r) => r.kind === "crew");
  const curators = open.filter((r) => r.kind === "curator");
  const over = rows.filter((r) => r.ends_at <= now);
  const list = (title: string, xs: Row[]) =>
    xs.length > 0 && (
      <section className="mt-7">
        <h2 className="px-5 text-sm text-mute">{title}</h2>
        <ul className="mt-2 space-y-2.5 px-4">
          {xs.map((c) => {
            const voted = c.clash_votes.some((v) => v.user_id === profile!.id);
            const a = c.clash_votes.filter((v) => v.pick === "a").length;
            const b = c.clash_votes.length - a;
            const done = c.ends_at <= now;
            return (
              <li key={c.id}>
                <Link href={`/clash/${c.id}`} className="block rounded-3xl bg-panel p-4">
                  <span className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                    <Cover album={c.a} thumb className={done && b > a ? "opacity-40" : ""} />
                    <span className="font-display text-lg text-mute">v</span>
                    <Cover album={c.b} thumb className={done && a > b ? "opacity-40" : ""} />
                  </span>
                  <span className="mt-3 block text-[15px] leading-snug">
                    {c.a.title} v {c.b.title}
                  </span>
                  <span className="mt-0.5 block text-sm text-mute">
                    {c.by ? `${c.by.display_name}'s clash · ` : ""}
                    {c.clash_votes.length} {c.clash_votes.length === 1 ? "vote" : "votes"} ·{" "}
                    {done ? (a === b ? "a draw" : `${a > b ? c.a.title : c.b.title} took it`) : voted ? "you've voted" : `closes ${nice(c.ends_at)}`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    );
  return (
    <main className="pb-6">
      <PageHead title="clash">Two records, five rounds, one winner.</PageHead>
      <div className="mt-4 px-5">
        <Link href="/clash/new" className="flex h-14 items-center justify-center rounded-full bg-paper font-medium text-ink">
          Start your own
        </Link>
      </div>
      {list("the crew's clash", crew)}
      {list("from the curators", curators)}
      {list("settled", over)}
    </main>
  );
}
