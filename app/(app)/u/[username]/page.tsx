import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import type { Album, FeedLog, Profile } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { Cover } from "@/components/Cover";
import { LogCard } from "@/components/LogCard";
import { Top4 } from "./Top4";
import { Shelf, type ShelfItem } from "@/components/Shelf";
import { GoesFor } from "@/components/GoesFor";
import { goesFor } from "@/lib/themes";
import { ShareCard } from "@/components/ShareCard";
import { tasteMatch, type Match } from "@/lib/match";
import { badgeName } from "@/lib/badges";
import { ShelfGame } from "@/components/ShelfGame";
import { Stubs, type Stub } from "@/components/Stubs";
import { OG } from "@/components/OG";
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
  searchParams: Promise<{ tab?: string }>;
}) {
  const { username } = await params;
  const { tab = "diary" } = await searchParams;
  const { supabase, profile: me } = await getMe();
  const { data: p } = await supabase.from("profiles").select("*").eq("username", username).maybeSingle();
  if (!p || !me) notFound();
  const person = p as Profile;
  const isMe = person.id === me.id;

  const [{ data: logsData }, { data: queueData }, { data: curatedByData }, { count: curatingCount }, { count: memberCount }, { data: ownData }, { data: gigData }, { data: badgeData }] = await Promise.all([
    supabase
      .from("logs")
      .select("*, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name)), log_comments!log_comments_log_id_fkey(count)")
      .eq("user_id", person.id)
      .order("listened_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("listen_list").select("added_at, albums(*)").eq("user_id", person.id).eq("kind", "listen").order("added_at", { ascending: false }),
    supabase
      .from("curations")
      .select("curator, created_at, profiles!curations_curator_fkey(username, display_name, hue, og, resident, vip)")
      .eq("person", person.id)
      .order("created_at", { ascending: false }),
    supabase.from("curations").select("person", { count: "exact", head: true }).eq("curator", person.id),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("listen_list").select("album_id, albums(*)").eq("user_id", person.id).eq("kind", "own").order("added_at", { ascending: false }),
    supabase.from("gig_people").select("status, rating, review, best_song, with_users, with_names, gigs(id, artist, venue, city, on_date)").eq("user_id", person.id).in("status", ["went", "going"]).limit(200),
    supabase.from("user_badges").select("badge").eq("user_id", person.id).order("earned_at"),
  ]);
  const nights = (gigData ?? []) as unknown as (Stub & { with_users: string[]; with_names: string[] })[];
  const tagged = [...new Set(nights.flatMap((g) => g.with_users))];
  const { data: company } = tagged.length ? await supabase.from("profiles").select("id, display_name").in("id", tagged) : { data: [] };
  const firstName = new Map((company ?? []).map((c) => [c.id as string, (c.display_name as string).split(" ")[0]]));
  const stubs: Stub[] = nights.map((g) => ({ ...g, company: [...g.with_users.map((u) => firstName.get(u)).filter((n) => n !== undefined), ...g.with_names] })).sort((a, b) => b.gigs.on_date.localeCompare(a.gigs.on_date));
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

  const rated = logs.filter((l) => l.rating != null).map((l) => Number(l.rating));
  const avg = rated.length ? logs.filter((l) => l.rating != null).reduce((a, l) => a + Number(l.score ?? l.rating), 0) / rated.length : null;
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

  // The shelf: every record they've rated (latest take on each), plus any they own.
  const owned = (ownData ?? []) as unknown as { album_id: string; albums: Album }[];
  const ownIds = new Set(owned.map((o) => o.album_id));
  const onShelf = new Map<string, ShelfItem>();
  for (const l of logs) if (!onShelf.has(l.album_id)) onShelf.set(l.album_id, { album: l.albums, log: l, own: ownIds.has(l.album_id) });
  for (const o of owned) if (!onShelf.has(o.album_id)) onShelf.set(o.album_id, { album: o.albums, log: null, own: true });
  const shelf = [...onShelf.values()];

  const themes = goesFor(logs);
  const untagged = isMe ? shelf.filter((i) => i.log && !i.log.tags?.length).map((i) => ({ logId: i.log!.id, review: i.log!.review, album: i.album })) : [];
  let shared: string[] = [];
  let match: Match | null = null;
  if (!isMe && logs.length) {
    const { data: my } = await supabase.from("logs").select("album_id, rating, score, review, tags, albums(title)").eq("user_id", me.id).order("listened_on", { ascending: false });
    const myLogs = ((my ?? []) as unknown as { album_id: string; rating: number | null; score: number | null; review: string; tags: string[]; albums: { title: string } }[]).map((l) => ({ ...l, title: l.albums.title }));
    match = tasteMatch(myLogs, logs.map((l) => ({ ...l, tags: l.tags ?? [], title: l.albums.title })));
    const ours = new Set(goesFor(myLogs, 12).map((x) => x.id));
    shared = themes.map((x) => x.id).filter((x) => ours.has(x));
  }

  const badges = [...(person.resident ? ["resident"] : []), ...(badgeData ?? []).map((b) => b.badge as string)].filter((b) => badgeName(b));

  const tabs = [
    { key: "diary", label: "sessions", n: logs.length },
    { key: "loved", label: "loved", n: lovedAlbums.length },
    { key: "next", label: "queued", n: queue.length },
  ];

  return (
    <main>
      <header className="safe-top px-5 pt-5">
        <div className="flex items-center gap-3">
          <Avatar name={person.display_name} hue={person.hue} size={48} />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center font-display text-[26px] leading-tight">
              <span className="truncate">{person.display_name}</span>
              <OG on={person.og} className="ml-1.5 !px-1 !text-[11px] !leading-[15px]" />
            </h1>
            <p className="truncate text-sm text-mute">
              @{person.username}
              {person.og && person.member_no ? ` · no. ${person.member_no} through the door` : ""}
            </p>
          </div>
          {isMe ? (
            <Link href="/welcome?edit=1" className="rounded-full border border-paper/25 px-4 py-2 text-sm font-medium">
              edit
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              {!iBlocked && <CurateButton personId={person.id} name={person.display_name} curating={iCurate} />}
              <PersonMenu admin={!!me.is_admin} vip={!!person.vip} personId={person.id} name={person.display_name} blocked={iBlocked} />
            </div>
          )}
        </div>
        {person.bio && <p className="mt-3 text-paper/85">{person.bio}</p>}
        {(badges.length > 0 || (isMe && !me.is_admin)) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <Link key={b} href="/badges" className={`flex h-8 items-center rounded-full px-3 text-[13px] font-medium ${b === "super" ? "bg-[#d4a017] text-paper" : "bg-paper text-ink"}`}>
                {badgeName(b)}
              </Link>
            ))}
            {isMe && !me.is_admin && (
              <Link href="/badges" className="flex h-8 items-center rounded-full border border-line px-3 text-[13px] text-mute">
                {badges.length ? "what's next" : "earn a badge"}
              </Link>
            )}
          </div>
        )}
        {iBlocked && (
          <p className="mt-3 rounded-xl bg-panel px-4 py-3 text-sm text-mute">
            You&apos;ve blocked {person.display_name.split(" ")[0]}. You won&apos;t see their posts, and they can&apos;t reach you. Unblock from the ··· menu.
          </p>
        )}
      </header>

      {match && (
        <section className="mx-5 mt-4 flex items-center gap-4 rounded-2xl bg-panel px-4 py-3.5">
          <span className="font-display text-[34px] leading-none tabular-nums">{match.pct}%</span>
          <span className="text-[15px] leading-snug">
            taste match, from {match.shared} records you&apos;ve both rated.
            {match.split && (
              <span className="block text-sm text-mute">
                You split on {match.split.title}: you {match.split.mine.toFixed(2)}, {person.display_name.split(" ")[0]} {match.split.theirs.toFixed(2)}
              </span>
            )}
            {!match.split && match.agree && <span className="block text-sm text-mute">You both love {match.agree}.</span>}
          </span>
        </section>
      )}

      <GoesFor name={person.display_name.split(" ")[0]} isMe={isMe} themes={themes} shared={shared} untagged={untagged} />

      {pendingInvites.length > 0 && <AdminInvites items={pendingInvites} />}

      <div className="mt-5">
        {shelf.length > 0 ? (
          <Shelf items={shelf} isMe={isMe} ownerId={person.id} ownerName={person.display_name} birthYear={birthYear} />
        ) : (
          <Empty text={isMe ? "Your shelf is empty. Rate the last album you played and it goes up here." : "Nothing on the shelf yet."} cta={isMe} />
        )}
      </div>

      {isMe && rated.length > 1 && (
        <div className="mt-6 px-5">
          <ShelfGame />
        </div>
      )}

      {logs.length > 0 && (
        <div className="mt-3 px-5">
          <ShareCard username={person.username} isMe={isMe} />
        </div>
      )}

      <Stubs rows={stubs} isMe={isMe} />

      <section className="mt-8 px-5">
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
              {rated.length} rated · avg <span className="text-paper">{avg!.toFixed(2)}</span>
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

      <section className="px-5 pt-2">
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
        <ShareButton
          title={`${person.display_name}'s shelf on curated`}
          text={isMe ? "My record shelf on curated" : `${person.display_name}'s record shelf on curated`}
          url={`/u/${person.username}`}
          label={isMe ? "Share my shelf" : "Share this shelf"}
        />
      </section>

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

      <div className="h-3" />
      {tab === "diary" &&
        (logs.length ? (
          logs.map((l) => <LogCard key={l.id} log={l} meId={me.id} showUser={false} />)
        ) : (
          <Empty text={isMe ? "No sessions yet. Rate the last album you played." : "Nothing rated yet."} cta={isMe} />
        ))}
      {tab === "loved" && (lovedAlbums.length ? <Grid albums={lovedAlbums} /> : <Empty text="No loved albums yet. Tap the heart when you rate one." />)}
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
