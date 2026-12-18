import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { Album, Comment, FeedLog, Profile } from "@/lib/types";
import { LogCard } from "@/components/LogCard";
import { Cover } from "@/components/Cover";
import { Avatar } from "@/components/Avatar";
import { Logo } from "@/components/Mark";
import { timeAgo } from "@/lib/time";
import { CurateButton } from "@/components/CurateButton";
import { CircleToggle } from "@/components/CircleToggle";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

const SELECT = "*, profiles!logs_user_id_fkey(username, display_name, hue), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)";
// Name the link explicitly: reactions and replies give other routes from a log to a person.
const PERSON = "profiles!logs_user_id_fkey(username, display_name, hue)";
const REPLIER = "profiles!log_comments_user_id_fkey(username, display_name, hue)";
type Person = Pick<Profile, "username" | "display_name" | "hue">;
type MonthRow = { id: string; user_id: string; album_id: string; rating: number | null; review: string; created_at: string; albums: Album; profiles: Person };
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
  const month = new Date(now - 30 * 864e5).toISOString();

  // The friends you curate: highlighted everywhere, and the only voices in "curated".
  const [{ data: curData }, { data: everyone }] = await Promise.all([
    supabase.from("curations").select("person").eq("curator", me.id),
    supabase.from("profiles").select("id, username, display_name, hue").neq("id", me.id).order("display_name"),
  ]);
  const curatedIds = new Set((curData ?? []).map((c) => c.person as string));
  // Once you've selected people, home opens on them (like following), unless you've chosen otherwise.
  const circle = circleParam ?? remembered ?? (curatedIds.size > 0 ? "curated" : "all");
  const curatedOnly = circle === "curated";
  const { data: crateData } = await supabase
    .from("listen_list")
    .select("kind, added_at, albums(id, title, artist, artwork_url)")
    .eq("user_id", me.id)
    .order("added_at", { ascending: false })
    .limit(120);
  const crates = (["listen", "vinyl", "live"] as const).map((k) => {
    const items = ((crateData ?? []) as unknown as { kind: string; albums: Album }[]).filter((r) => r.kind === k).map((r) => r.albums);
    return { k, items, label: k === "listen" ? "queued" : k, hint: k === "listen" ? "to listen to" : k === "vinyl" ? "to buy" : "to see" };
  });

  let feedQuery = supabase.from("logs").select(SELECT).order("created_at", { ascending: false }).limit(30);
  if (onlyReviews) feedQuery = feedQuery.neq("review", "");
  if (curatedOnly) feedQuery = feedQuery.in("user_id", [...curatedIds, me.id]);

  const [{ data: feedData }, { data: monthData }, { data: weekReplies }] = await Promise.all([
    feedQuery,
    supabase
      .from("logs")
      .select(`id, user_id, album_id, rating, review, created_at, albums(id, title, artist, artwork_url, kind, year), ${PERSON}`)
      .gte("created_at", month)
      .limit(500),
    supabase.from("log_comments").select(`id, log_id, user_id, body, created_at, ${REPLIER}`).gte("created_at", week).order("created_at", { ascending: false }).limit(400),
  ]);
  const logs = (feedData ?? []) as FeedLog[];
  // In "curated", every section shows only you and the curators you've picked.
  const inCircle = (uid: string) => !curatedOnly || uid === me.id || curatedIds.has(uid);
  const monthRows = ((monthData ?? []) as unknown as MonthRow[]).filter((r) => inCircle(r.user_id));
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

  // ---- This week's pulse.
  const weekRows = monthRows.filter((r) => r.created_at >= week);
  const rated = weekRows.filter((r) => r.rating != null).map((r) => Number(r.rating));
  const avg = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null;
  const reviewsThisWeek = weekRows.filter((r) => r.review).length;

  const perAlbum = new Map<string, { album: Album; n: number; sum: number; rated: number; by: Map<string, Person> }>();
  for (const r of monthRows) {
    const a = perAlbum.get(r.album_id) ?? { album: r.albums, n: 0, sum: 0, rated: 0, by: new Map() };
    a.n++;
    a.by.set(r.user_id, r.profiles);
    if (r.rating != null) {
      a.sum += Number(r.rating);
      a.rated++;
    }
    perAlbum.set(r.album_id, a);
  }
  const popular = [...perAlbum.values()].sort((a, b) => b.n - a.n || b.sum / (b.rated || 1) - a.sum / (a.rated || 1)).slice(0, 10);
  const topRated = [...perAlbum.values()].filter((a) => a.rated > 0).sort((a, b) => b.sum / b.rated - a.sum / a.rated || b.rated - a.rated)[0];

  const activity = new Map<string, { p: Person; n: number }>();
  for (const r of weekRows) activity.set(r.user_id, { p: r.profiles, n: (activity.get(r.user_id)?.n ?? 0) + 1 });
  for (const r of replies) activity.set(r.user_id, { p: r.profiles, n: (activity.get(r.user_id)?.n ?? 0) + 1 });
  const onARoll = [...activity.values()].sort((a, b) => b.n - a.n)[0];
  const seenAt = me.activity_seen_at ?? "";

  const tiles = [
    { k: "rated", v: String(weekRows.length) },
    { k: "reviews", v: String(reviewsThisWeek) },
    { k: "replies", v: String(replies.length) },
    { k: "avg rating", v: avg ? avg.toFixed(1) : "–" },
  ];

  return (
    <main className="pb-4">
      <header className="safe-top sticky top-0 z-20 bg-ink/85 backdrop-blur-xl">
        <div className="flex items-center justify-between px-5 py-3">
          <Logo size={26} />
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
          <p className="mt-1 text-sm text-mute">Their posts get highlighted on home, and this view shows only them. They&apos;ll see you selected them.</p>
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

      {/* ---- Pulse ---- */}
      <section className="px-5 pt-2">
        <h1 className="font-display text-[34px] leading-tight">{greeting(me.display_name)}</h1>
        <p className="text-sm text-mute">
          {curatedOnly ? "just you and your selectors, across the whole page." : "everything the curators are playing and saying. Things meant for you land in your inbox."}
        </p>
        <div className="mt-5 grid grid-cols-4 gap-3">
          {tiles.map((t) => (
            <div key={t.k} className="border-t border-paper pt-2">
              <p className="font-display text-[30px] leading-none tabular-nums">{t.v}</p>
              <p className="mt-1 text-[11px] leading-tight text-mute">{t.k}</p>
            </div>
          ))}
        </div>

        {(topRated || onARoll) && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {topRated && (
              <Link href={`/album/${topRated.album.id}`} className="relative overflow-hidden rounded-2xl bg-panel p-3">
                {topRated.album.artwork_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={topRated.album.artwork_url.replace(/\/\d+x\d+bb\./, "/300x300bb.")} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-150 object-cover opacity-15 blur-2xl" />
                )}
                <span className="relative block text-[11px] font-medium text-mute">top rated this month</span>
                <span className="relative mt-2 flex items-center gap-2.5">
                  <Cover album={topRated.album} className="w-11 shrink-0" rounded="rounded" thumb />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{topRated.album.title}</span>
                    <span className="block text-sm text-mute">★ {(topRated.sum / topRated.rated).toFixed(1)}</span>
                  </span>
                </span>
              </Link>
            )}
            {onARoll && (
              <Link href={`/u/${onARoll.p.username}`} className="rounded-2xl bg-panel p-3">
                <span className="block text-[11px] font-medium text-mute">on a roll</span>
                <span className="mt-2 flex items-center gap-2.5">
                  <Avatar name={onARoll.p.display_name} hue={onARoll.p.hue} size={44} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{onARoll.p.display_name}</span>
                    <span className="block text-sm text-mute">
                      {onARoll.n} {onARoll.n === 1 ? "post" : "posts"} this week
                    </span>
                  </span>
                </span>
              </Link>
            )}
          </div>
        )}
      </section>

      {/* ---- Your crates: queued, vinyl, live ---- */}
      <section className="mt-6 px-5">
        <div className="grid grid-cols-3 gap-2">
          {crates.map((c) => (
            <Link key={c.k} href={c.k === "listen" ? "/listen" : `/listen?crate=${c.k}`} className="rounded-2xl bg-panel p-3 transition active:scale-[.98]">
              <span className="flex h-9 items-center">
                {c.items.length ? (
                  c.items.slice(0, 3).map((a, i) => (
                    <span key={a.id} className="relative h-9 w-9 overflow-hidden rounded-[3px] ring-2 ring-panel" style={{ marginLeft: i ? -14 : 0, zIndex: 3 - i }}>
                      <Cover album={a} rounded="rounded-[3px]" thumb />
                    </span>
                  ))
                ) : (
                  <span className="h-9 w-9 rounded-[3px] border border-dashed border-line" />
                )}
              </span>
              <span className="mt-2 block text-[15px] leading-tight">
                <span className="tabular-nums">{c.items.length}</span> {c.label}
              </span>
              <span className="block text-xs text-mute">{c.hint}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---- Hot threads ---- */}
      {hot.length > 0 && (
        <section className="mt-7">
          <div className="flex items-baseline justify-between px-5">
            <h2 className="font-display text-[22px]">catch up</h2>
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

      {/* ---- Popular ---- */}
      {popular.length > 1 && (
        <section className="mt-7">
          <h2 className="px-5 font-display text-[22px]">wheel ups</h2>
          <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto px-5 pb-1">
            {popular.map((p) => (
              <Link key={p.album.id} href={`/album/${p.album.id}`} className="w-[116px] shrink-0 snap-start">
                <Cover album={p.album} className="shadow-lg" thumb />
                <p className="mt-2 truncate text-sm font-semibold">{p.album.title}</p>
                <p className="flex items-center gap-1 text-xs text-mute">
                  <span className="flex -space-x-1.5">
                    {[...p.by.values()].slice(0, 3).map((x) => (
                      <span key={x.username} className="rounded-full ring-2 ring-ink">
                        <Avatar name={x.display_name} hue={x.hue} size={16} />
                      </span>
                    ))}
                  </span>
                  {p.rated ? `★ ${(p.sum / p.rated).toFixed(1)}` : `${p.n} ratings`}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ---- Feed ---- */}
      <section className="mt-7">
        <div className="px-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[22px]">latest</h2>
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
                  Invite friends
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
