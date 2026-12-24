import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { Album, Comment, FeedLog, Profile } from "@/lib/types";
import { LogCard } from "@/components/LogCard";
import { Cover } from "@/components/Cover";
import { Avatar } from "@/components/Avatar";
import { SleeveMark } from "@/components/Mark";
import { OG } from "@/components/OG";
import { RecordRows } from "@/components/RecordRows";
import { picksFor, tallies } from "@/lib/picks";
import { fetchAndSaveNotes } from "@/lib/notes";
import { after } from "next/server";
import { timeAgo } from "@/lib/time";
import { CurateButton } from "@/components/CurateButton";
import { CircleToggle } from "@/components/CircleToggle";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const SELECT = "*, profiles!logs_user_id_fkey(username, display_name, hue, og), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)";
// Name the link explicitly: reactions and replies give other routes from a log to a person.
const PERSON = "profiles!logs_user_id_fkey(username, display_name, hue, og)";
const REPLIER = "profiles!log_comments_user_id_fkey(username, display_name, hue, og)";
type Person = Pick<Profile, "username" | "display_name" | "hue"> & { og?: boolean };
type GroupRow = {
  user_id: string;
  album_id: string;
  rating: number | null;
  created_at: string;
  albums: Album;
  profiles: Person;
  log_likes: { user_id: string }[];
  log_comments: { count: number }[];
};
type ReplyRow = Comment;

function greeting(name: string) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(new Date()));
  const part = h < 5 ? "Late one" : h < 12 ? "Morning" : h < 18 ? "Afternoon" : "Evening";
  return `${part}, ${name.split(" ")[0]}`;
}

export default async function Feed({ searchParams }: { searchParams: Promise<{ show?: string; circle?: string }> }) {
  const { show, circle: circleParam } = await searchParams;
  // The switch remembers your last choice; a link can still say which view to open.
  const remembered = (await cookies()).get("circle")?.value;
  const onlyReviews = show === "reviews";
  const { supabase, profile } = await getMe();
  const me = profile!;
  const now = Date.now();
  const week = new Date(now - 7 * 864e5).toISOString();
  const season = new Date(now - 90 * 864e5).toISOString();

  // The friends you curate: highlighted everywhere, and the only voices in "curated".
  const [{ data: curData }, { data: everyone }, { data: mineData }] = await Promise.all([
    supabase.from("curations").select("person").eq("curator", me.id),
    supabase.from("profiles").select("id, username, display_name, hue, og").neq("id", me.id).order("display_name"),
    supabase.from("logs").select("album_id").eq("user_id", me.id),
  ]);
  const curatedIds = new Set((curData ?? []).map((c) => c.person as string));
  // Once you've selected people, the cypher opens on them (like following), unless you've chosen otherwise.
  const circle = circleParam ?? remembered ?? (curatedIds.size > 0 ? "curated" : "all");
  const curatedOnly = circle === "curated";
  let feedQuery = supabase.from("logs").select(SELECT).order("created_at", { ascending: false }).limit(30);
  if (onlyReviews) feedQuery = feedQuery.neq("review", "");
  if (curatedOnly) feedQuery = feedQuery.in("user_id", [...curatedIds, me.id]);

  const [{ data: feedData }, { data: groupData }, { data: weekReplies }, { data: notesData }] = await Promise.all([
    feedQuery,
    supabase
      .from("logs")
      .select(`user_id, album_id, rating, created_at, albums(id, title, artist, artwork_url, kind, year, genre), log_likes(user_id), log_comments!log_comments_log_id_fkey(count), ${PERSON}`)
      .gte("created_at", season)
      .order("created_at", { ascending: false })
      .limit(600),
    supabase.from("log_comments").select(`id, log_id, user_id, body, created_at, ${REPLIER}`).gte("created_at", week).order("created_at", { ascending: false }).limit(400),
    supabase.from("album_notes").select("album_id, producers").limit(2000),
  ]);
  const logs = (feedData ?? []) as FeedLog[];
  // In "curated", every section shows only you and the curators you've picked.
  const inCircle = (uid: string) => !curatedOnly || uid === me.id || curatedIds.has(uid);
  const groupAll = (groupData ?? []) as unknown as GroupRow[];
  const group = groupAll.filter((r) => inCircle(r.user_id));
  const replies = ((weekReplies ?? []) as unknown as ReplyRow[]).filter((r) => inCircle(r.user_id));

  // ---- Hot threads: reviews with the most replies this week, freshest first on ties.
  const threads = new Map<string, { n: number; last: string; people: Map<string, Person>; lastBody: string; lastBy: string }>();
  for (const r of replies) {
    const t = threads.get(r.log_id) ?? { n: 0, last: r.created_at, people: new Map(), lastBody: r.body, lastBy: r.profiles.display_name };
    t.n++;
    t.people.set(r.user_id, r.profiles);
    threads.set(r.log_id, t);
  }
  const hotIds = [...threads.entries()]
    .sort((a, b) => b[1].n - a[1].n || +new Date(b[1].last) - +new Date(a[1].last))
    .slice(0, 6)
    .map(([id]) => id);

  // Latest replies for the cards on screen, plus the hot threads' own reviews.
  const feedIds = logs.map((l) => l.id);
  const missingHot = hotIds.filter((id) => !feedIds.includes(id));
  const [{ data: cardReplies }, { data: hotLogs }] = await Promise.all([
    feedIds.length
      ? supabase.from("log_comments").select(`id, log_id, user_id, body, created_at, ${REPLIER}`).in("log_id", feedIds).order("created_at", { ascending: false }).limit(300)
      : Promise.resolve({ data: [] }),
    missingHot.length ? supabase.from("logs").select(SELECT).in("id", missingHot) : Promise.resolve({ data: [] }),
  ]);
  const byLog = new Map<string, Comment[]>();
  for (const c of (cardReplies ?? []) as unknown as Comment[]) {
    const list = byLog.get(c.log_id) ?? [];
    if (list.length < 2) list.unshift(c); // newest two, shown oldest first
    byLog.set(c.log_id, list);
  }
  for (const l of logs) l.replies = byLog.get(l.id) ?? [];
  const logById = new Map<string, FeedLog>([...logs, ...((hotLogs ?? []) as unknown as FeedLog[])].map((l) => [l.id, l]));
  const hot = hotIds.map((id) => ({ log: logById.get(id), t: threads.get(id)! })).filter((h) => h.log && inCircle(h.log.user_id)) as { log: FeedLog; t: NonNullable<ReturnType<typeof threads.get>> }[];

  // ---- Records: what's spinning, what's earned a wheel up, what's top shelf, and picks for you.
  const toRow = (r: GroupRow) => ({
    user_id: r.user_id,
    album_id: r.album_id,
    rating: r.rating == null ? null : Number(r.rating),
    created_at: r.created_at,
    name: r.profiles.display_name,
    album: r.albums,
    buzz: r.log_likes.filter((l) => l.user_id !== r.user_id).length + (r.log_comments[0]?.count ?? 0),
  });
  const t = tallies(group.map(toRow), now);
  const heard = new Set((mineData ?? []).map((r) => r.album_id as string));
  const names = (p: Map<string, string>) => {
    const n = [...p.values()].map((x) => x.split(" ")[0]);
    return n.length > 2 ? `${n[0]}, ${n[1]} +${n.length - 2}` : n.join(" & ");
  };
  const rowsOfRecords = [
    {
      key: "spinning",
      label: "now spinning",
      hint: "what other curators are playing that you haven't rated",
      empty: "You've rated everything the others are playing.",
      items: t.recent
        .filter((a) => !heard.has(a.album.id) && [...a.people.keys()].some((id) => id !== me.id))
        .slice(0, 20)
        .map((a) => ({ album: a.album, line: `${names(a.people)} · ${timeAgo(a.latest)}` })),
    },
    {
      key: "wheelups",
      label: "wheel ups",
      hint: "the crowd wants it again: rated by a few of you, or getting a reaction",
      empty: "Nothing's earned one yet. It takes two curators rating a record, or a review that gets people going.",
      items: t.wheelUps.map((a) => ({ album: a.album, line: `★ ${t.avg(a).toFixed(1)} · ${names(a.people)}` })),
    },
    {
      key: "topshelf",
      label: "top shelf",
      hint: "everything averaging 4.5 or more",
      empty: "Nothing at 4.5 or above yet.",
      items: t.topShelf.map((a) => ({ album: a.album, line: `★ ${t.avg(a).toFixed(1)} · ${names(a.people)}` })),
    },
  ];
  const producers = new Map((notesData ?? []).map((n) => [n.album_id as string, (n.producers ?? []) as string[]]));
  const picks = picksFor(me.id, groupAll.map(toRow), curatedIds, producers, heard, new Date(now).toISOString().slice(0, 10));

  // Look up liner notes for a few rated records that don't have them yet, once the page has gone.
  const missing = [...new Map(groupAll.map((r) => [r.album_id, r.albums])).values()].filter((a) => !producers.has(a.id)).slice(0, 4);
  if (missing.length)
    after(async () => {
      for (const a of missing) await fetchAndSaveNotes(supabase, a).catch(() => {});
    });

  // ---- Residents: who's been most active this week.
  const activity = new Map<string, { p: Person; n: number }>();
  const bump = (id: string, p: Person) => activity.set(id, { p, n: (activity.get(id)?.n ?? 0) + 1 });
  for (const r of group) if (r.created_at >= week) bump(r.user_id, r.profiles);
  for (const r of replies) bump(r.user_id, r.profiles);
  const residents = [...activity.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  const seenAt = me.activity_seen_at ?? "";

  return (
    <main className="pb-4">
      <header className="safe-top sticky top-0 z-20 bg-ink/85 backdrop-blur-xl">
        <div className="flex items-center justify-between px-5 py-3">
          <SleeveMark height={26} />
          <div className="flex items-center gap-2">
            <Link href="/invite" className="rounded-full border border-paper/15 px-4 py-2 text-sm font-medium text-paper">
              invite
            </Link>
          </div>
        </div>
        <div className="px-5 pb-3">
          <CircleToggle circle={curatedOnly ? "curated" : "all"} show={show} count={curatedIds.size} />
        </div>
      </header>

      {curatedOnly && curatedIds.size === 0 && (
        <div className="mx-4 mt-3 rounded-2xl bg-panel p-5">
          <p className="text-[17px]">Select the curators whose taste you trust.</p>
          <p className="mt-1 text-sm text-mute">Their posts get highlighted in the cypher, and this view shows only them. They&apos;ll see you selected them.</p>
          <div className="mt-4 space-y-2">
            {((everyone ?? []) as { id: string; username: string; display_name: string; hue: number }[]).map((f) => (
              <div key={f.id} className="flex items-center gap-3">
                <Link href={`/u/${f.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar name={f.display_name} hue={f.hue} size={34} />
                  <span className="truncate">{f.display_name}</span>
                </Link>
                <CurateButton personId={f.id} name={f.display_name} curating={false} size="sm" />
              </div>
            ))}
          </div>
        </div>
      )}

      <section className="px-5 pt-2">
        <h1 className="font-display text-[34px] leading-tight">cypher</h1>
        <p className="text-sm text-mute">
          {greeting(me.display_name)}. {curatedOnly ? "Just you and your selectors in the circle." : "Step in, everyone gets a turn."}
        </p>
      </section>

      {/* ---- Residents ---- */}
      {residents.length > 0 && (
        <section className="mt-5">
          <h2 className="px-5 text-sm text-mute">residents this week</h2>
          <div className="no-scrollbar mt-2.5 flex gap-4 overflow-x-auto px-5 pb-1">
            {residents.map(({ p, n }) => (
              <Link key={p.username} href={`/u/${p.username}`} className="w-[62px] shrink-0 text-center" aria-label={`${p.display_name}, ${n} posts this week`}>
                <Avatar name={p.display_name} hue={p.hue} size={54} />
                <span className="mt-1.5 block truncate text-[13px] leading-tight">{p.display_name.split(" ")[0]}</span>
                {p.og && <OG on className="!ml-0" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ---- Hot threads ---- */}
      {hot.length > 0 && (
        <section className="mt-7">
          <div className="flex items-baseline justify-between px-5">
            <h2 className="font-display text-[22px]">in the mix</h2>
            <span className="text-xs text-mute">busiest threads this week</span>
          </div>
          <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto px-5 pb-1">
            {hot.map(({ log, t }) => {
              const unread = seenAt && t.last > seenAt;
              return (
                <Link key={log.id} href={`/review/${log.id}`} className="relative w-[268px] shrink-0 snap-start overflow-hidden rounded-3xl bg-panel p-4">
                  {log.albums.artwork_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={log.albums.artwork_url.replace(/\/\d+x\d+bb\./, "/300x300bb.")} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-150 object-cover opacity-15 blur-2xl" />
                  )}
                  <span className="relative flex items-center gap-3">
                    <Cover album={log.albums} className="w-12 shrink-0" rounded="rounded" thumb />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{log.albums.title}</span>
                      <span className="block truncate text-xs text-mute">{log.profiles.display_name}&apos;s review</span>
                    </span>
                    {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-coral" aria-label="New replies" />}
                  </span>
                  <span className="relative mt-3 line-clamp-2 block text-[14px] leading-snug text-paper/90">
                    <b className="font-semibold">{t.lastBy}:</b> {t.lastBody}
                  </span>
                  <span className="relative mt-3 flex items-center justify-between">
                    <span className="flex -space-x-2">
                      {[...t.people.values()].slice(0, 5).map((p) => (
                        <span key={p.username} className="rounded-full ring-2 ring-panel">
                          <Avatar name={p.display_name} hue={p.hue} size={24} />
                        </span>
                      ))}
                    </span>
                    <span className="text-xs text-mute">
                      {t.n} {t.n === 1 ? "reply" : "replies"} · {timeAgo(t.last)}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ---- Picks for you ---- */}
      {picks.length > 0 && (
        <section className="mt-8">
          <h2 className="px-5 font-display text-[22px]">putting you on</h2>
          <div className="no-scrollbar mt-3 flex snap-x scroll-pl-5 gap-3 overflow-x-auto px-5 pb-1">
            {picks.map((p, i) => (
              <Link key={p.album.id} href={`/album/${p.album.id}`} className="flex w-[272px] shrink-0 snap-start gap-3 rounded-3xl bg-panel p-3 transition active:scale-[.98]">
                <Cover album={p.album} className="w-[84px] shrink-0" thumb />
                <span className="flex min-w-0 flex-1 flex-col">
                  {i === 0 && <span className="text-[11px] text-mute">today&apos;s pick</span>}
                  <span className="line-clamp-1 text-[15px] font-semibold leading-tight">{p.album.title}</span>
                  <span className="truncate text-sm text-mute">{p.album.artist}</span>
                  <span className="mt-auto line-clamp-2 pt-1 text-[13px] leading-snug text-paper/80">{p.reason}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <RecordRows rows={rowsOfRecords} />

      {/* ---- Feed ---- */}
      <section className="mt-8">
        <div className="px-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[22px]">fresh in</h2>
            <Link
              href={`/?${new URLSearchParams({ circle, ...(onlyReviews ? {} : { show: "reviews" }) })}`}
              scroll={false}
              replace
              aria-pressed={onlyReviews}
              className={`flex h-9 items-center rounded-full border px-3.5 text-sm ${onlyReviews ? "border-paper bg-paper text-ink" : "border-line text-mute"}`}
            >
              reviews only
            </Link>
          </div>
        </div>

        <div className="mt-3">
          {logs.length === 0 ? (
            <div className="mx-4 rounded-3xl bg-panel p-6">
              <p className="font-display text-3xl leading-tight">
                {onlyReviews ? "No reviews yet." : "Quiet in here."} <em>Start something.</em>
              </p>
              <p className="mt-2 text-mute">Rate an album and write a line or two. That gives curators something to react to.</p>
              <div className="mt-5 flex gap-2">
                <Link href="/search?log=1" className="rounded-full bg-gold px-5 py-3 font-semibold text-ink">
                  Rate an album
                </Link>
                <Link href="/invite" className="rounded-full bg-ink px-5 py-3 font-semibold">
                  Invite curators
                </Link>
              </div>
            </div>
          ) : (
            logs.map((l) => <LogCard key={l.id} log={l} meId={me.id} curated={curatedIds.has(l.user_id)} />)
          )}
        </div>
      </section>
    </main>
  );
}
