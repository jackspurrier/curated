import Link from "next/link";
import { getMe } from "@/lib/supabase/server";
import type { Album, Comment, FeedLog, Profile } from "@/lib/types";
import { LogCard } from "@/components/LogCard";
import { Cover } from "@/components/Cover";
import { Avatar } from "@/components/Avatar";
import { SleeveMark } from "@/components/Mark";
import { MomentCard, StackCard } from "@/components/FeedExtras";
import { moments, weave } from "@/lib/feed";
import { PicksRow } from "@/components/PicksRow";
import { currentRounds } from "@/lib/rounds";
import { artistKey, fetchAndSaveSimilar } from "@/lib/similar";
import { monday, nice, today } from "@/lib/week";
import { picksFor } from "@/lib/picks";
import { fetchAndSaveNotes } from "@/lib/notes";
import { after } from "next/server";
import { timeAgo } from "@/lib/time";
import { CurateButton } from "@/components/CurateButton";
import { CircleToggle } from "@/components/CircleToggle";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";
// Room for the look-ups that run after the page has gone.
export const maxDuration = 60;

const SELECT = "*, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)";
// Name the link explicitly: reactions and replies give other routes from a log to a person.
const PERSON = "profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip)";
const REPLIER = "profiles!log_comments_user_id_fkey(username, display_name, hue, og, resident, vip)";
type Person = Pick<Profile, "username" | "display_name" | "hue"> & { og?: boolean; resident?: boolean; vip?: boolean; };
type GroupRow = {
  user_id: string;
  album_id: string;
  rating: number | null;
  score: number | null;
  review: string;
  tags: string[];
  quiet: boolean;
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
    supabase.from("profiles").select("id, username, display_name, hue, og, resident, vip").neq("id", me.id).order("display_name"),
    supabase.from("logs").select("album_id").eq("user_id", me.id),
  ]);
  const curatedIds = new Set((curData ?? []).map((c) => c.person as string));
  // Once you've selected people, the cypher opens on them (like following), unless you've chosen otherwise.
  const circle = circleParam ?? remembered ?? (curatedIds.size > 0 ? "curated" : "all");
  const curatedOnly = circle === "curated";
  let feedQuery = supabase.from("logs").select(SELECT).eq("quiet", false).order("created_at", { ascending: false }).limit(30);
  if (onlyReviews) feedQuery = feedQuery.neq("review", "");
  if (curatedOnly) feedQuery = feedQuery.in("user_id", [...curatedIds, me.id]);

  const [{ data: feedData }, { data: groupData }, { data: weekReplies }, { data: notesData }, rounds, { data: crateData }, { data: nights }, { data: passedData }, { data: backedData }, { data: simData }, { data: nextGigs }, happened, { data: myQuiz }] = await Promise.all([
    feedQuery,
    supabase
      .from("logs")
      .select(`user_id, album_id, rating, score, review, tags, quiet, created_at, albums(id, title, artist, artwork_url, kind, year, genre), log_likes(user_id), log_comments!log_comments_log_id_fkey(count), ${PERSON}`)
      .gte("created_at", season)
      .order("created_at", { ascending: false })
      .limit(600),
    supabase.from("log_comments").select(`id, log_id, user_id, body, created_at, ${REPLIER}`).gte("created_at", week).order("created_at", { ascending: false }).limit(400),
    supabase.from("album_notes").select("album_id, producers").limit(2000),
    currentRounds(supabase),
    supabase.from("listen_list").select("album_id, kind, albums(id, title, artist, artwork_url, kind, year, genre)").eq("user_id", me.id),
    supabase.from("gig_people").select("status, rating, gigs(id, artist, on_date)").eq("user_id", me.id),
    supabase.from("pick_skips").select("album_id").eq("user_id", me.id),
    supabase.from("clash_votes").select("clash_id, pick, clashes(album_a, album_b)").eq("user_id", me.id),
    supabase.from("similar_artists").select("artist_key, artist, albums, fetched_at").limit(1000),
    supabase.from("gigs").select("id, artist, city, on_date, gig_people(user_id)").gte("on_date", today()).order("on_date").limit(20),
    moments(supabase, new Date(now - 21 * 864e5).toISOString()),
    supabase.from("quiz_scores").select("score").eq("week", monday()).eq("user_id", me.id).maybeSingle(),
  ]);
  const logs = (feedData ?? []) as FeedLog[];
  // In "curated", every section shows only you and the curators you've picked.
  const inCircle = (uid: string) => !curatedOnly || uid === me.id || curatedIds.has(uid);
  const groupAll = (groupData ?? []) as unknown as GroupRow[];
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
  const hot = hotIds.map((id) => ({ log: logById.get(id), t: threads.get(id)! })).filter((h) => h.log && !h.log.quiet && inCircle(h.log.user_id)) as { log: FeedLog; t: NonNullable<ReturnType<typeof threads.get>> }[];

  // ---- Records: what's spinning, what's earned a wheel up, what's top shelf, and picks for you.
  const toRow = (r: GroupRow) => ({
    user_id: r.user_id,
    album_id: r.album_id,
    rating: r.rating == null ? null : Number(r.rating),
    created_at: r.created_at,
    name: r.profiles.display_name,
    score: r.score == null ? null : Number(r.score),
    review: r.review,
    tags: r.tags,
    quiet: r.quiet,
    album: r.albums,
    buzz: r.log_likes.filter((l) => l.user_id !== r.user_id).length + (r.log_comments[0]?.count ?? 0),
  });
  const heard = new Set((mineData ?? []).map((r) => r.album_id as string));
  const producers = new Map((notesData ?? []).map((n) => [n.album_id as string, (n.producers ?? []) as string[]]));
  const crate = (crateData ?? []) as unknown as { album_id: string; kind: string; albums: Album }[];
  const votes = (backedData ?? []) as unknown as { clash_id: string; pick: "a" | "b"; clashes: { album_a: string; album_b: string } }[];
  const similar = new Map(((simData ?? []) as { artist_key: string; artist: string; albums: Album[]; fetched_at: string }[]).map((x) => [x.artist_key, x]));
  // Your best-loved artists, best first: the starting points for looking beyond the crew.
  const loves = [
    ...new Set(
      groupAll
        .filter((r) => r.user_id === me.id && Number(r.rating) >= 4)
        .sort((a, b) => Number(b.score) - Number(a.score))
        .map((r) => r.albums.artist)
    ),
  ].slice(0, 8);
  const myGigs = (nights ?? []) as unknown as { status: string; rating: number | null; gigs: { id: string; artist: string; on_date: string } }[];
  const picks = picksFor(me.id, groupAll.map(toRow), {
    selectors: curatedIds,
    producers,
    skip: new Set([...heard, ...crate.map((c) => c.album_id)]),
    passed: new Set((passedData ?? []).map((r) => r.album_id as string)),
    owned: crate.filter((c) => c.kind === "own").map((c) => c.albums),
    wantLive: crate.filter((c) => c.kind === "live").map((c) => c.albums),
    gigs: myGigs.filter((g) => g.status === "went").map((g) => ({ artist: g.gigs.artist, rating: g.rating == null ? null : Number(g.rating) })),
    backed: new Set(votes.map((v) => (v.pick === "a" ? v.clashes.album_a : v.clashes.album_b))),
    similar: loves.map((a) => similar.get(artistKey(a))).filter((x) => x !== undefined),
    today: today(),
  });


  // Look up liner notes for a few rated records that don't have them yet, once the page has gone.
  const missing = [...new Map(groupAll.map((r) => [r.album_id, r.albums])).values()].filter((a) => !producers.has(a.id)).slice(0, 4);
  // And who else fans of your favourites play, a couple of artists at a time (looked up again after two months).
  const stale = new Date(now - 60 * 864e5).toISOString();
  const unknown = loves.filter((a) => artistKey(a) && (similar.get(artistKey(a))?.fetched_at ?? "") < stale).slice(0, 2);
  after(async () => {
      await supabase.rpc("refresh_badges");
      for (const a of missing) await fetchAndSaveNotes(supabase, a).catch(() => {});
      for (const a of unknown) await fetchAndSaveSimilar(supabase, a, groupAll.find((r) => r.user_id === me.id && r.albums.artist === a)?.albums.genre).catch(() => {});
    });
  const gigsSoon = ((nextGigs ?? []) as unknown as { id: string; artist: string; city: string; on_date: string; gig_people: { user_id: string }[] }[]).filter((g) => g.gig_people.length);
  const votedCrew = !!rounds.clash && votes.some((v) => v.clash_id === rounds.clash!.id);

  const feed = weave(logs, onlyReviews ? [] : happened.filter((m) => !m.user_id || inCircle(m.user_id)));

  // ---- Your turn: the first of these that's still waiting for you.
  const { weekly, clash } = rounds;
  const onNow = !!weekly && weekly.week <= today();
  const ratedWeekly = !!weekly && heard.has(weekly.album_id);
  const owed = myGigs.find((g) => g.status === "going" && g.gigs.on_date < today());
  const turn: { title: string; go: string; href: string; albums: { id: string; title: string; artist: string; artwork_url: string | null }[] } =
    heard.size < 5
      ? { title: heard.size ? "Your shelf could use a few more." : "Your shelf's empty.", go: "Tap albums you love", href: "/start", albums: [] }
      : owed
        ? { title: `How was ${owed.gigs.artist}?`, go: "Rate the night", href: `/gigs/${owed.gigs.id}`, albums: [] }
        : clash && !votedCrew
          ? { title: `${clash.a.title} or ${clash.b.title}?`, go: "Pick a side", href: `/clash/${clash.id}`, albums: [clash.a, clash.b] }
          : !myQuiz
            ? { title: "This week's quiz is waiting.", go: "Have a go", href: "/quiz", albums: [] }
            : onNow && !ratedWeekly
              ? { title: `Everyone's playing ${weekly.albums.title}.`, go: "Play it, then rate it", href: "/week", albums: [weekly.albums] }
              : picks[0]
                ? { title: `Heard ${picks[0].album.title}?`, go: picks[0].reason, href: `/album/${picks[0].album.id}`, albums: [picks[0].album] }
                : { title: "Rate a stack.", go: "One sleeve at a time", href: "/quick", albums: [] };
  const tiles = [
    { name: "record of the week", href: "/week", line: weekly?.albums.title ?? "Coming soon", sub: !weekly ? "" : !onNow ? `from ${nice(weekly.week, { weekday: "long" })}` : weekly.profiles ? `off ${weekly.profiles.display_name.split(" ")[0]}'s shelf` : weekly.albums.artist, done: onNow && ratedWeekly },
    { name: "clash", href: clash ? `/clash/${clash.id}` : "/clash", line: clash ? `${clash.a.title} v ${clash.b.title}` : "Start your own", sub: votedCrew ? "see the score" : clash ? "pick a side" : "two records, one winner", done: votedCrew },
    { name: "quiz", href: "/quiz", line: myQuiz ? `You got ${myQuiz.score}` : "How well do you know the crew's records?", sub: myQuiz ? "see the table" : "new every Monday", done: !!myQuiz },
    { name: "gigs", href: "/gigs", line: gigsSoon[0]?.artist ?? "Been to anything good?", sub: gigsSoon[0] ? `${nice(gigsSoon[0].on_date, { day: "numeric", month: "short" })} · ${gigsSoon[0].gig_people.length} in` : "add a night out", done: false },
  ];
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

      {/* ---- Your turn: the next thing you haven't done ---- */}
      <section className="mt-4 px-4">
        <Link href={turn.href} className="flex items-center gap-4 rounded-3xl bg-paper p-4 text-ink transition active:scale-[.99]">
          {turn.albums.length > 0 && (
            <span className="relative h-[92px] shrink-0" style={{ width: turn.albums.length > 1 ? 124 : 92 }}>
              <Cover album={turn.albums[0]} className={turn.albums.length > 1 ? "!absolute left-0 top-0 w-[76px]" : "w-[92px]"} thumb />
              {turn.albums[1] && <Cover album={turn.albums[1]} className="!absolute bottom-0 right-0 w-[76px]" thumb />}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm opacity-70">your turn</span>
            <span className="mt-0.5 block font-display text-[22px] leading-[1.12]">{turn.title}</span>
            <span className="mt-1.5 block text-[15px] underline decoration-ink/40 underline-offset-4">{turn.go}</span>
          </span>
        </Link>
      </section>

      {/* ---- This week: always here, ticked off as you go ---- */}
      <section className="mt-3 grid grid-cols-2 gap-2.5 px-4" aria-label="This week">
        {tiles.map((x) => (
          <Link key={x.href} href={x.href} className="flex min-h-[92px] flex-col rounded-3xl bg-panel p-3.5">
            <span className="flex items-center justify-between text-sm text-mute">
              {x.name}
              {x.done && (
                <span className="text-paper" aria-label="done">
                  ✓
                </span>
              )}
            </span>
            <span className="mt-1 line-clamp-2 text-[15px] font-medium leading-tight">{x.line}</span>
            <span className="mt-auto truncate pt-1 text-sm text-mute">{x.sub}</span>
          </Link>
        ))}
      </section>

      <PicksRow picks={picks.map(({ album, reason }) => ({ album, reason }))} />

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
            feed.map((f) =>
              f.kind === "log" ? (
                <LogCard key={f.log.id} log={f.log} meId={me.id} curated={curatedIds.has(f.log.user_id)} />
              ) : f.kind === "stack" ? (
                <StackCard key={f.logs[0].id} logs={f.logs} />
              ) : (
                <MomentCard key={f.moment.key} m={f.moment} />
              )
            )
          )}
        </div>
      </section>
    </main>
  );
}
