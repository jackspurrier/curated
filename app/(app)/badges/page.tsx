import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import { BADGES } from "@/lib/badges";
import { PageHead } from "@/components/PageHead";
import { Avatar } from "@/components/Avatar";

export const dynamic = "force-dynamic";

type Who = { username: string; display_name: string; hue: number };

export default async function Badges() {
  const { supabase, profile } = await getMe();
  await supabase.rpc("refresh_badges");
  const [{ data: held }, { data: progress }, { data: residents }] = await Promise.all([
    supabase.from("user_badges").select("badge, user_id, profiles!user_badges_user_id_fkey(username, display_name, hue)").order("earned_at"),
    supabase.rpc("my_badge_progress"),
    supabase.from("profiles").select("id, username, display_name, hue").eq("resident", true),
  ]);
  const by = new Map<string, (Who & { id: string })[]>([["resident", (residents ?? []) as (Who & { id: string })[]]]);
  for (const h of (held ?? []) as unknown as { badge: string; user_id: string; profiles: Who }[]) by.set(h.badge, [...(by.get(h.badge) ?? []), { ...h.profiles, id: h.user_id }]);
  const mine = new Map(((progress ?? []) as { badge: string; n: number; target: number }[]).map((p) => [p.badge, p]));
  const out = !!profile!.is_admin;
  return (
    <main className="pb-6">
      <PageHead title="badges">{out ? "For everyone but you. You run the place." : "For the people who make this worth opening."}</PageHead>
      <ul className="mt-5 space-y-2.5 px-4">
        {BADGES.map((b) => {
          const who = by.get(b.k) ?? [];
          const got = who.some((w) => w.id === profile!.id);
          const p = mine.get(b.k);
          return (
            <li key={b.k} className={`rounded-3xl p-4 ${got ? "bg-paper text-ink" : "bg-panel"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[21px] leading-tight">{b.name}</h2>
                  <p className={`mt-0.5 text-[15px] leading-snug ${got ? "opacity-75" : "text-mute"}`}>{b.how}</p>
                </div>
                {got && <span className="shrink-0 text-sm">yours ✓</span>}
              </div>
              {!got && !out && p && (
                <div className="mt-3 flex items-center gap-3">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" aria-hidden>
                    <span className="block h-full bg-paper" style={{ width: `${Math.min(100, (p.n / p.target) * 100)}%` }} />
                  </span>
                  <span className="text-sm tabular-nums text-mute">
                    {Math.min(p.n, p.target)} of {p.target}
                  </span>
                </div>
              )}
              {who.length > 0 && (
                <div className="mt-3 flex items-center gap-2 text-sm">
                  <span className="flex -space-x-2">
                    {who.slice(0, 5).map((w) => (
                      <Link key={w.id} href={`/u/${w.username}`} aria-label={w.display_name} className={`rounded-full ring-2 ${got ? "ring-paper" : "ring-panel"}`}>
                        <Avatar name={w.display_name} hue={w.hue} size={28} />
                      </Link>
                    ))}
                  </span>
                  <span className={got ? "opacity-75" : "text-mute"}>
                    {who.slice(0, 2).map((w) => w.display_name.split(" ")[0]).join(", ")}
                    {who.length > 2 && ` +${who.length - 2}`}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
