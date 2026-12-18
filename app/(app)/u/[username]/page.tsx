import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import type { Album, FeedLog, Profile } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Cover } from "@/components/Cover";
import { LogCard } from "@/components/LogCard";
import { Top4 } from "./Top4";
import { CurateButton } from "@/components/CurateButton";
import { ShareButton } from "@/components/ShareButton";
import { PersonMenu } from "@/components/PersonMenu";
import { AccountSettings } from "@/components/AccountSettings";
import { AdminInvites, type PendingInvite } from "@/components/AdminInvites";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string; year?: string; season?: string; place?: string; age?: string }>;
}) {
  const { username } = await params;
  const { tab = "diary", year: fYear, season: fSeason, place: fPlace, age: fAge } = await searchParams;
  const { supabase, profile: me } = await getMe();
  const { data: p } = await supabase.from("profiles").select("*").eq("username", username).maybeSingle();
  if (!p || !me) notFound();
  const person = p as Profile;
  const isMe = person.id === me.id;

  const [{ data: logsData }, { data: queueData }, { data: curatedByData }, { count: curatingCount }, { count: memberCount }] = await Promise.all([
    supabase
      .from("logs")
      .select("*, profiles!logs_user_id_fkey(username, display_name, hue), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)")
      .eq("user_id", person.id)
      .order("listened_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("listen_list").select("added_at, albums(*)").eq("user_id", person.id).eq("kind", "listen").order("added_at", { ascending: false }),
    supabase
      .from("curations")
      .select("curator, created_at, profiles!curations_curator_fkey(username, display_name, hue)")
      .eq("person", person.id)
      .order("created_at", { ascending: false }),
    supabase.from("curations").select("person", { count: "exact", head: true }).eq("curator", person.id),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
  ]);
  const curatedBy = (curatedByData ?? []) as unknown as { curator: string; profiles: { username: string; display_name: string; hue: number } }[];
  const iCurate = curatedBy.some((c) => c.curator === me.id);
  // Blocks: whether I've blocked this person, and (on my own profile) everyone I've blocked.
  const { data: blockRows } = await supabase.from("blocks").select("blocked, profiles!blocks_blocked_fkey(id, display_name, hue)").eq("blocker", me.id);
  const blocks = (blockRows ?? []) as unknown as { blocked: string; profiles: { id: string; display_name: string; hue: number } }[];
  const iBlocked = blocks.some((b) => b.blocked === person.id);
  const blockedPeople = blocks.map((b) => b.profiles);


  // Admin: proposals waiting for review, shown only on the admin's own profile.
  let pendingInvites: PendingInvite[] = [];
  if (isMe && me.is_admin) {
    const { data: rows } = await supabase
      .from("invite_proposals")
      .select(
        "id, name, note, created_at, invite_proposal_emails(email), profiles!invite_proposals_proposed_by_fkey(display_name), invite_votes(user_id, profiles!invite_votes_user_id_fkey(display_name))"
      )
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    pendingInvites = ((rows ?? []) as unknown as {
      id: string;
      name: string;
      note: string;
      created_at: string;
      invite_proposal_emails: { email: string } | { email: string }[] | null;
      profiles: { display_name: string };
      invite_votes: { user_id: string; profiles: { display_name: string } }[];
    }[])
      .map((r) => ({
        id: r.id,
        name: r.name,
        note: r.note,
        created_at: r.created_at,
        email: Array.isArray(r.invite_proposal_emails) ? r.invite_proposal_emails[0]?.email ?? null : r.invite_proposal_emails?.email ?? null,
        proposer: r.profiles.display_name,
        votes: r.invite_votes.map((v) => v.profiles.display_name),
      }))
      .sort((a, b) => b.votes.length - a.votes.length);
  }
  const others = Math.max(0, (memberCount ?? 1) - 1);
  const logs = (logsData ?? []) as FeedLog[];
  const queue = ((queueData ?? []) as unknown as { albums: Album }[]).map((q) => q.albums);

  const year = new Date().getFullYear();
  const thisYear = logs.filter((l) => l.listened_on.startsWith(String(year))).length;
  const rated = logs.filter((l) => l.rating != null).map((l) => Number(l.rating));
  const avg = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null;
  const uniqueAlbums = new Map<string, Album>();
  for (const l of logs) if (!uniqueAlbums.has(l.album_id)) uniqueAlbums.set(l.album_id, l.albums);
  const lovedAlbums = [...new Map(logs.filter((l) => l.loved).map((l) => [l.album_id, l.albums])).values()];
  const buckets = Array.from({ length: 10 }, (_, i) => rated.filter((r) => r === (i + 1) / 2).length);
  const peak = Math.max(1, ...buckets);

  const top4 = person.top4.map((id) => uniqueAlbums.get(id)).filter(Boolean) as Album[];

  // Your private settings (birth year, place stamps): only ever read on your own profile.
  const { data: settings } = isMe
    ? await supabase.from("private_settings").select("birth_year, stamp_place").eq("user_id", me.id).maybeSingle()
    : { data: null };
  const birthYear: number | null = settings?.birth_year ?? null;

  // Diary filters: year, season, place, and (your own profile only) how old you were.
  const yearOf = (l: FeedLog) => Number(l.listened_on.slice(0, 4));
  const ageOf = (l: FeedLog) => (birthYear ? yearOf(l) - birthYear : null);
  const diary = logs.filter(
    (l) =>
      (!fYear || String(yearOf(l)) === fYear) &&
      (!fSeason || l.season === fSeason) &&
      (!fPlace || l.city === fPlace) &&
      (!fAge || !isMe || String(ageOf(l)) === fAge)
  );
  const uniq = <T,>(xs: (T | null | undefined)[]) => [...new Set(xs.filter((x): x is T => x != null && x !== ""))];
  const years = uniq(logs.map(yearOf)).sort((a, b) => b - a);
  const seasons = (["spring", "summer", "autumn", "winter"] as const).filter((x) => logs.some((l) => l.season === x));
  const placeCounts = new Map<string, number>();
  for (const l of logs) if (l.city) placeCounts.set(l.city, (placeCounts.get(l.city) ?? 0) + 1);
  const places = [...placeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c]) => c);
  const ages = isMe && birthYear ? uniq(logs.map(ageOf)).sort((a, b) => (b as number) - (a as number)) : [];
  const filtering = !!(fYear || fSeason || fPlace || fAge);
  const filterHref = (key: string, value: string | null) => {
    const p = new URLSearchParams();
    const cur: Record<string, string | undefined> = { year: fYear, season: fSeason, place: fPlace, age: fAge };
    cur[key] = value ?? undefined;
    for (const [k, v] of Object.entries(cur)) if (v) p.set(k, v);
    const q = p.toString();
    return `/u/${person.username}${q ? `?${q}` : ""}`;
  };

  const tabs = [
    { key: "diary", label: "diary", n: logs.length },
    { key: "loved", label: "loved", n: lovedAlbums.length },
    { key: "next", label: "queued", n: queue.length },
  ];

  return (
    <main>
      <header className="safe-top px-5 pt-6">
        <div className="flex items-center gap-4">
          <Avatar name={person.display_name} hue={person.hue} size={68} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[34px] leading-tight">{person.display_name}</h1>
            <p className="text-sm text-mute">@{person.username}</p>
          </div>
          {isMe ? (
            <Link href="/welcome?edit=1" className="rounded-full border border-paper/25 px-4 py-2 text-sm font-medium">
              edit
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              {!iBlocked && <CurateButton personId={person.id} name={person.display_name} curating={iCurate} />}
              <PersonMenu personId={person.id} name={person.display_name} blocked={iBlocked} />
            </div>
          )}
        </div>
        {person.bio && <p className="mt-3 text-paper/85">{person.bio}</p>}
        <div className="-mt-1">
          <ShareButton
            title={`${person.display_name} on curated`}
            text={isMe ? "My records on curated" : `${person.display_name}'s records on curated`}
            url={`/u/${person.username}`}
            label={isMe ? "Share my profile" : "Share profile"}
          />
        </div>
        {iBlocked && (
          <p className="mt-3 rounded-xl bg-panel px-4 py-3 text-sm text-mute">
            You&apos;ve blocked {person.display_name.split(" ")[0]}. You won&apos;t see their posts, and they can&apos;t reach you. Unblock from the ··· menu.
          </p>
        )}

        {/* Being someone's selector is the thing to collect. */}
        <div className="mt-5 border-t border-paper pt-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[15px]">
              selected by{" "}
              <span className="font-display text-[26px] tabular-nums">{curatedBy.length}</span>
              <span className="text-mute"> of {others}</span>
            </p>
            <p className="text-sm text-mute">selects {curatingCount ?? 0}</p>
          </div>
          <div className="mt-2 flex h-1.5 gap-[3px]" aria-hidden>
            {Array.from({ length: Math.max(others, 1) }).map((_, i) => (
              <span key={i} className={`flex-1 ${i < curatedBy.length ? "bg-paper" : "bg-line"}`} />
            ))}
          </div>
          {curatedBy.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {curatedBy.map((c) => (
                <Link key={c.curator} href={`/u/${c.profiles.username}`} className="flex h-8 items-center gap-1.5 rounded-full border border-line pl-1 pr-3 text-sm">
                  <Avatar name={c.profiles.display_name} hue={c.profiles.hue} size={24} />
                  {c.profiles.display_name}
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-mute">
              {isMe ? "No one's selected you yet. Post reviews worth following." : `No one's selected ${person.display_name.split(" ")[0]} yet.`}
            </p>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-3 gap-2">
          {[
            [String(uniqueAlbums.size), "albums"],
            [String(thisYear), `in ${year}`],
            [avg ? avg.toFixed(1) : "–", "avg rating"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-2xl bg-panel px-3 py-3">
              <dt className="sr-only">{l}</dt>
              <dd className="font-display text-3xl leading-none">{v}</dd>
              <p className="mt-1 text-xs text-mute">{l}</p>
            </div>
          ))}
        </dl>
      </header>

      {pendingInvites.length > 0 && <AdminInvites items={pendingInvites} />}

      <section className="mt-6 px-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-[22px]">high fidelity five</h2>
          <span className="text-sm text-mute">all-time top five</span>
        </div>
        <Top4 isMe={isMe} top={top4} options={[...uniqueAlbums.values()]} />
      </section>

      {rated.length > 0 && (
        <section className="mt-7 px-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm text-mute">ratings</h2>
            <p className="text-sm text-mute">
              {rated.length} rated · avg <span className="text-paper">{avg!.toFixed(1)}</span>
            </p>
          </div>
          <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label={`Ratings spread: ${buckets.map((n, i) => `${(i + 1) / 2} stars ${n}`).join(", ")}`}>
            {buckets.map((n, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                {n > 0 && <span className="text-[11px] tabular-nums text-mute">{n}</span>}
                <div className="w-full bg-paper" style={{ height: n ? `${Math.max(6, (n / peak) * 88)}px` : "2px", opacity: n ? 1 : 0.15 }} />
              </div>
            ))}
          </div>
          <div className="mt-1.5 flex gap-[3px] border-t border-paper pt-1.5 text-[10px] text-mute">
            {buckets.map((_, i) => (
              <span key={i} className="flex-1 text-center">
                {i % 2 === 1 ? `${(i + 1) / 2}★` : ""}
              </span>
            ))}
          </div>
        </section>
      )}

      <nav className="sticky top-0 z-10 mt-6 flex gap-1 border-b border-line bg-ink/90 px-3 backdrop-blur-xl">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/u/${person.username}?tab=${t.key}`}
            replace
            scroll={false}
            className={`relative px-3 py-3 text-sm font-medium ${tab === t.key ? "text-paper" : "text-mute"}`}
          >
            {t.label} <span className="text-mute">{t.n}</span>
            {tab === t.key && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded bg-gold" />}
          </Link>
        ))}
      </nav>

      {tab === "diary" && logs.length > 1 && (years.length > 1 || seasons.length > 1 || places.length > 0 || ages.length > 0) && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-5 pb-1 pt-3 text-sm" aria-label="Filter diary">
          <Link
            href={`/u/${person.username}`}
            scroll={false}
            replace
            className={`flex h-8 shrink-0 items-center rounded-full px-3 ${!filtering ? "bg-paper text-ink" : "border border-line text-mute"}`}
          >
            all
          </Link>
          {[
            ...years.map((y) => ["year", String(y), String(y)] as const),
            ...seasons.map((x) => ["season", x, x] as const),
            ...places.map((c) => ["place", c, `in ${c}`] as const),
            ...ages.map((a) => ["age", String(a), `at ${a}`] as const),
          ].map(([k, v, label]) => {
            const on = ({ year: fYear, season: fSeason, place: fPlace, age: fAge } as Record<string, string | undefined>)[k] === v;
            return (
              <Link
                key={`${k}-${v}`}
                href={filterHref(k, on ? null : v)}
                scroll={false}
                replace
                aria-pressed={on}
                className={`flex h-8 shrink-0 items-center rounded-full px-3 ${on ? "bg-paper text-ink" : "border border-line text-mute"}`}
              >
                {label}
              </Link>
            );
          })}
        </div>
      )}
      {tab === "diary" && filtering && (
        <p className="px-5 pt-3 text-sm text-mute">
          {[fSeason, fYear, fPlace && `in ${fPlace}`, fAge && `when ${isMe ? "you were" : "they were"} ${fAge}`].filter(Boolean).join(" ")} ·{" "}
          <span className="tabular-nums">{diary.length}</span> {diary.length === 1 ? "record" : "records"}
        </p>
      )}
      {tab === "diary" &&
        (logs.length ? (
          diary.map((l) => <LogCard key={l.id} log={l} meId={me.id} showUser={false} />)
        ) : (
          <Empty text={isMe ? "Your diary is empty. Rate the last album you played." : "Nothing rated yet."} cta={isMe} />
        ))}
      {tab === "loved" && (lovedAlbums.length ? <Grid albums={lovedAlbums} /> : <Empty text="No loved albums yet. Tap the heart when you log one." />)}
      {tab === "next" && (queue.length ? <Grid albums={queue} /> : <Empty text="Nothing queued. Tap the crate on any album." />)}

      {isMe && <AccountSettings blocked={blockedPeople} birthYear={birthYear} stampPlace={settings?.stamp_place ?? true} />}
    </main>
  );
}

function Grid({ albums }: { albums: Album[] }) {
  return (
    <div className="grid grid-cols-3 gap-3 px-5 pt-4">
      {albums.map((a) => (
        <Link key={a.id} href={`/album/${a.id}`}>
          <Cover album={a} className="shadow-md" thumb />
        </Link>
      ))}
    </div>
  );
}

function Empty({ text, cta }: { text: string; cta?: boolean }) {
  return (
    <div className="px-5 py-10 text-center">
      <p className="text-mute">{text}</p>
      {cta && (
        <Link href="/search?log=1" className="mt-4 inline-block rounded-full bg-gold px-5 py-3 font-semibold text-ink">
          Rate an album
        </Link>
      )}
    </div>
  );
}
