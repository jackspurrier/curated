import Link from "next/link";
import { after } from "next/server";
import { getMe } from "@/lib/supabase/server";
import { Avatar } from "@/components/Avatar";
import { timeAgo } from "@/lib/time";
import { OG } from "@/components/OG";

export const dynamic = "force-dynamic";

type Item = {
  kind: "like" | "reply_reaction" | "reply" | "mention" | "suggestion" | "suggestion_listened" | "curated";
  at: string;
  log_id: string | null;
  album_id: string | null;
  rating: number | null;
  actor_username: string;
  actor_name: string;
  actor_hue: number;
  album_title: string | null;
  album_art: string | null;
  body: string | null;
  on_mine: boolean;
};

export default async function ActivityPage() {
  const { supabase, profile } = await getMe();
  const seenAt = profile?.activity_seen_at ? new Date(profile.activity_seen_at).getTime() : 0;
  const [{ data }, { data: ogRows }] = await Promise.all([
    supabase.rpc("my_activity", { max_rows: 60 }),
    supabase.from("profiles").select("username, og, resident, vip"),
  ]);
  const ogs = new Map((ogRows ?? []).map((r) => [r.username as string, r]));
  const items = (data ?? []) as Item[];
  // Opening this page counts as reading it: mark it after the page has been sent.
  after(() => supabase.from("profiles").update({ activity_seen_at: new Date().toISOString() }).eq("id", profile!.id));

  const fresh = items.filter((i) => new Date(i.at).getTime() > seenAt);
  const older = items.filter((i) => new Date(i.at).getTime() <= seenAt);

  return (
    <main>
      <header className="safe-top px-5 pt-4">
        <h1 className="font-display text-[34px] leading-tight">shouts</h1>
        <p className="text-sm text-mute">Who&apos;s shouting you: reactions, replies, tags, records people think you&apos;ll love, and who selected you.</p>
      </header>

      {items.length === 0 ? (
        <div className="mx-5 mt-6 rounded-3xl bg-panel p-6 text-center">
          <p className="text-paper/85">Nothing yet. When curators like or reply to your reviews, it shows up here.</p>
          <Link href="/" className="mt-4 inline-block rounded-full bg-gold px-5 py-3 font-semibold text-ink">
            Join the cypher
          </Link>
        </div>
      ) : (
        <>
          {fresh.length > 0 && <Group title="new" items={fresh} ogs={ogs} highlight />}
          {older.length > 0 && <Group title={fresh.length ? "earlier" : "recent"} items={older} ogs={ogs} />}
        </>
      )}
    </main>
  );
}

function Group({ title, items, ogs, highlight }: { title: string; items: Item[]; ogs: Map<string, { og?: boolean; resident?: boolean; vip?: boolean }>; highlight?: boolean }) {
  return (
    <section className="mt-6">
      <h2 className="px-5 text-sm font-semibold text-mute">{title}</h2>
      <ul className="mt-1">
        {items.map((i, n) => (
          <li key={`${i.kind}-${i.log_id ?? i.album_id}-${i.at}-${n}`}>
            <Link
              href={i.kind === "curated" ? `/u/${i.actor_username}` : i.kind === "suggestion" || !i.log_id ? `/album/${i.album_id}` : `/review/${i.log_id}`}
              className={`flex gap-3 px-5 py-3 transition active:bg-panel ${highlight ? "bg-panel" : ""}`}
            >
              <span className="relative shrink-0">
                <Avatar name={i.actor_name} hue={i.actor_hue} size={40} />
                <span
                  className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-panel text-[11px] text-paper ring-2 ring-ink"
                  aria-hidden
                >
                  {badge(i)}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug">
                  <b className="font-semibold">{i.actor_name}</b>
                  <OG on={ogs.get(i.actor_username)?.og} resident={ogs.get(i.actor_username)?.resident} vip={ogs.get(i.actor_username)?.vip} /> {verb(i)} {i.album_title && <b className="font-semibold">{i.album_title}</b>}
                  {i.kind === "suggestion_listened" && i.rating ? <span className="text-mute"> · ★ {Number(i.rating)}</span> : null}
                </span>
                {i.kind !== "like" && i.body && (
                  <span className="mt-0.5 line-clamp-2 block text-[15px] text-paper/75">
                    &ldquo;{i.kind === "reply_reaction" ? i.body.split(" ").slice(1).join(" ") : i.body}&rdquo;
                  </span>
                )}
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

function verb(i: Item) {
  switch (i.kind) {
    case "like":
      return `reacted ${i.body ?? "🔥"} to your review of`;
    case "reply_reaction":
      return `reacted ${(i.body ?? "🔥").split(" ")[0]} to your reply on`;
    case "reply":
      return i.on_mine ? "replied to your review of" : "also replied on";
    case "mention":
      return i.on_mine ? "tagged you in their review of" : "tagged you in a reply on";
    case "suggestion":
      return "is putting you on to";
    case "suggestion_listened":
      return "listened to the record you put them on to,";
    case "curated":
      return "selected you. Your posts now show in their selectors.";
  }
}

function badge(i: Item) {
  switch (i.kind) {
    case "like":
      return (i.body ?? "♥").slice(0, 2);
    case "reply_reaction":
      return (i.body ?? "♥").split(" ")[0];
    case "reply":
      return "”";
    case "mention":
      return "@";
    case "suggestion":
      return "→";
    case "suggestion_listened":
      return "✓";
    case "curated":
      return "★";
  }
}
