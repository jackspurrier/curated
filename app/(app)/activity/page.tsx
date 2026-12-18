import Link from "next/link";
import { after } from "next/server";
import { getMe } from "@/lib/supabase/server";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";

export const dynamic = "force-dynamic";

type Item = {
  kind: "like" | "reply";
  at: string;
  log_id: string;
  actor_username: string;
  actor_name: string;
  actor_hue: number;
  album_title: string;
  album_art: string | null;
  body: string | null;
  on_mine: boolean;
};

export default async function ActivityPage() {
  const { supabase, profile } = await getMe();
  const seenAt = profile?.activity_seen_at ? new Date(profile.activity_seen_at).getTime() : 0;
  const { data } = await supabase.rpc("my_activity", { max_rows: 60 });
  const items = (data ?? []) as Item[];
  // Opening this page counts as reading it: mark it after the page has been sent.
  after(() => supabase.from("profiles").update({ activity_seen_at: new Date().toISOString() }).eq("id", profile!.id));

  const fresh = items.filter((i) => new Date(i.at).getTime() > seenAt);
  const older = items.filter((i) => new Date(i.at).getTime() <= seenAt);

  return (
    <main>
      <header className="safe-top px-5 pt-4">
        <h1 className="font-display text-[34px] leading-tight">inbox</h1>
        <p className="text-sm text-mute">Just what&apos;s for you: reactions and replies to your reviews, and new replies in threads you&apos;ve joined. Everything else is on home.</p>
      </header>

      {items.length === 0 ? (
        <div className="mx-5 mt-6 rounded-3xl bg-panel p-6 text-center">
          <p className="text-paper/85">Nothing yet. When friends like or reply to your reviews, it shows up here.</p>
          <Link href="/" className="mt-4 inline-block rounded-full bg-gold px-5 py-3 font-semibold text-ink">
            See what friends are saying
          </Link>
        </div>
      ) : (
        <>
          {fresh.length > 0 && <Group title="new" items={fresh} highlight />}
          {older.length > 0 && <Group title={fresh.length ? "earlier" : "recent"} items={older} />}
        </>
      )}
    </main>
  );
}

function Group({ title, items, highlight }: { title: string; items: Item[]; highlight?: boolean }) {
  return (
    <section className="mt-6">
      <h2 className="px-5 text-sm font-semibold text-mute">{title}</h2>
      <ul className="mt-1">
        {items.map((i, n) => (
          <li key={`${i.kind}-${i.log_id}-${i.at}-${n}`}>
            <Link href={`/review/${i.log_id}`} className={`flex gap-3 px-5 py-3 transition active:bg-panel ${highlight ? "bg-panel" : ""}`}>
              <span className="relative shrink-0">
                <Avatar name={i.actor_name} hue={i.actor_hue} size={40} />
                <span
                  className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full text-[10px] ring-2 ring-ink ${
                    i.kind === "like" ? "bg-coral text-ink" : "bg-gold text-ink"
                  }`}
                  aria-hidden
                >
                  {i.kind === "like" ? (i.body ?? "♥").slice(0, 2) : "”"}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug">
                  <b className="font-semibold">{i.actor_name}</b>{" "}
                  {i.kind === "like"
                    ? `reacted ${i.body ?? "❤️"} to your review of`
                    : i.on_mine
                      ? "replied to your review of"
                      : "also replied on"}{" "}
                  <b className="font-semibold">{i.album_title}</b>
                </span>
                {i.kind === "reply" && i.body && <span className="mt-0.5 line-clamp-2 block text-[15px] text-paper/75">&ldquo;{i.body}&rdquo;</span>}
                <span className="mt-0.5 block text-xs text-mute">{timeAgo(i.at)}</span>
              </span>
              {i.album_art && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.album_art} alt="" className="h-12 w-12 shrink-0 rounded object-cover" loading="lazy" />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
