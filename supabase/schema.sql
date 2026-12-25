-- =====================================================================
-- Curated — database schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Then run the one line at the very bottom with YOUR email.
-- =====================================================================

-- ---------- Invite list ----------
create table if not exists public.allowed_emails (
  email text primary key,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null default '',
  bio text not null default '',
  hue int not null default 30,
  top4 text[] not null default '{}',
  onboarded boolean not null default false,
  activity_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ---------- Albums (cached from the iTunes catalogue) ----------
create table if not exists public.albums (
  id text primary key,                 -- iTunes collectionId
  title text not null,
  artist text not null,
  year int,
  artwork_url text,
  track_count int,
  kind text not null default 'LP',     -- 'LP' | 'EP'
  genre text,
  spotify_url text,
  artist_id text,                      -- iTunes artistId
  created_at timestamptz not null default now()
);
create index if not exists albums_artist_idx on public.albums (artist_id);

-- ---------- Logs (a listen, with optional rating / review) ----------
create table if not exists public.logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  album_id text not null references public.albums(id) on delete cascade,
  rating numeric(2,1) check (rating is null or (rating >= 0.5 and rating <= 5)),
  loved boolean not null default false,
  review text not null default '',
  listened_on date not null default current_date,
  relisten boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists logs_created_idx on public.logs (created_at desc);
create index if not exists logs_album_idx on public.logs (album_id);
create index if not exists logs_user_idx on public.logs (user_id, listened_on desc);

-- ---------- Emoji reactions on logs ----------
create table if not exists public.log_likes (
  log_id uuid not null references public.logs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null default '❤️' check (emoji in ('❤️','🔥','🤯','🥲','😴','💯')),
  created_at timestamptz not null default now(),
  primary key (log_id, user_id, emoji)
);

-- ---------- Replies on reviews ----------
create table if not exists public.log_comments (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.logs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists log_comments_log_idx on public.log_comments (log_id, created_at);

-- ---------- Listen list ("up next") ----------
create table if not exists public.listen_list (
  user_id uuid not null references public.profiles(id) on delete cascade,
  album_id text not null references public.albums(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, album_id)
);

-- ---------- Helpers ----------
-- Is the signed-in user on the invite list?
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.allowed_emails
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Can this email sign in? (Called from the login screen before sending a link.)
create or replace function public.is_invited(check_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed_emails where lower(email) = lower(trim(check_email)));
$$;
grant execute on function public.is_invited(text) to anon, authenticated;

-- New sign-up → create a profile with a starter username.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  base text := regexp_replace(lower(split_part(new.email, '@', 1)), '[^a-z0-9_]', '', 'g');
  candidate text;
  n int := 0;
begin
  if base = '' then base := 'listener'; end if;
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := base || n::text;
  end loop;
  insert into public.profiles (id, username, display_name, hue)
  values (new.id, candidate, initcap(base), (floor(random() * 360))::int);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block sign-ups from emails that aren't invited.
create or replace function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.allowed_emails where lower(email) = lower(new.email)) then
    raise exception 'Curated is invite-only';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_invite_before on auth.users;
create trigger enforce_invite_before
  before insert on auth.users
  for each row execute function public.enforce_invite();

-- ---------- Row-level security ----------
alter table public.allowed_emails enable row level security;
alter table public.profiles enable row level security;
alter table public.albums enable row level security;
alter table public.logs enable row level security;
alter table public.log_likes enable row level security;
alter table public.listen_list enable row level security;
alter table public.log_comments enable row level security;

-- Invite list: members can see it and invite more friends.
drop policy if exists "members read invites" on public.allowed_emails;
create policy "members read invites" on public.allowed_emails for select using (public.is_member());
drop policy if exists "members invite" on public.allowed_emails;
create policy "members invite" on public.allowed_emails for insert
  with check (public.is_member() and invited_by = auth.uid());

-- Profiles: members see everyone; you edit only yourself.
drop policy if exists "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles for select using (public.is_member());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

-- Albums: shared cache any member can read and add to.
drop policy if exists "members read albums" on public.albums;
create policy "members read albums" on public.albums for select using (public.is_member());
drop policy if exists "members add albums" on public.albums;
create policy "members add albums" on public.albums for insert with check (public.is_member());
drop policy if exists "members update albums" on public.albums;
create policy "members update albums" on public.albums for update using (public.is_member());

-- Logs: members read all; you write only your own.
drop policy if exists "members read logs" on public.logs;
create policy "members read logs" on public.logs for select using (public.is_member());
drop policy if exists "own logs insert" on public.logs;
create policy "own logs insert" on public.logs for insert with check (public.is_member() and user_id = auth.uid());
drop policy if exists "own logs update" on public.logs;
create policy "own logs update" on public.logs for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own logs delete" on public.logs;
create policy "own logs delete" on public.logs for delete using (user_id = auth.uid());

-- Likes
drop policy if exists "members read likes" on public.log_likes;
create policy "members read likes" on public.log_likes for select using (public.is_member());
drop policy if exists "own likes insert" on public.log_likes;
create policy "own likes insert" on public.log_likes for insert with check (public.is_member() and user_id = auth.uid());
drop policy if exists "own likes delete" on public.log_likes;
create policy "own likes delete" on public.log_likes for delete using (user_id = auth.uid());

-- Replies: members read all; you write and delete your own.
drop policy if exists "members read comments" on public.log_comments;
create policy "members read comments" on public.log_comments for select using (public.is_member());
drop policy if exists "own comments insert" on public.log_comments;
create policy "own comments insert" on public.log_comments for insert with check (public.is_member() and user_id = auth.uid());
drop policy if exists "own comments delete" on public.log_comments;
create policy "own comments delete" on public.log_comments for delete using (user_id = auth.uid());

-- Listen list: members can see each other's; you edit your own.
drop policy if exists "members read listen list" on public.listen_list;
create policy "members read listen list" on public.listen_list for select using (public.is_member());
drop policy if exists "own listen insert" on public.listen_list;
create policy "own listen insert" on public.listen_list for insert with check (public.is_member() and user_id = auth.uid());
drop policy if exists "own listen delete" on public.listen_list;
create policy "own listen delete" on public.listen_list for delete using (user_id = auth.uid());

-- Activity: likes and replies on your reviews, and replies in threads you've joined.
create or replace function public.my_activity(max_rows int default 60)
returns table (kind text, at timestamptz, log_id uuid, actor_username text, actor_name text, actor_hue int,
               album_title text, album_art text, body text, on_mine boolean)
language sql stable security invoker set search_path = public as $$
  with me as (select auth.uid() as id),
  joined as (select distinct c.log_id from log_comments c, me where c.user_id = me.id)
  select * from (
    select 'like'::text, ll.created_at, l.id, p.username, p.display_name, p.hue, a.title, a.artwork_url, ll.emoji, true
    from log_likes ll join logs l on l.id = ll.log_id join profiles p on p.id = ll.user_id join albums a on a.id = l.album_id, me
    where l.user_id = me.id and ll.user_id <> me.id
    union all
    select 'reply'::text, c.created_at, l.id, p.username, p.display_name, p.hue, a.title, a.artwork_url, c.body, (l.user_id = me.id)
    from log_comments c join logs l on l.id = c.log_id join profiles p on p.id = c.user_id join albums a on a.id = l.album_id, me
    where c.user_id <> me.id and (l.user_id = me.id or c.log_id in (select log_id from joined))
  ) t
  order by 2 desc
  limit max_rows;
$$;

create or replace function public.unread_activity() returns int
language sql stable security invoker set search_path = public as $$
  with me as (select p.id, p.activity_seen_at as seen from public.profiles p where p.id = (select auth.uid()))
  select (
    (select count(*) from public.log_likes ll join public.logs l on l.id = ll.log_id, me
      where l.user_id = me.id and ll.user_id <> me.id and ll.created_at > me.seen)
  + (select count(*) from public.log_comments c join public.logs l on l.id = c.log_id, me
      where c.user_id <> me.id and c.created_at > me.seen
        and (l.user_id = me.id or exists (select 1 from public.log_comments mine where mine.log_id = c.log_id and mine.user_id = me.id)))
  )::int;
$$;
create index if not exists log_comments_user_idx on public.log_comments (user_id, log_id);
create index if not exists log_likes_user_idx on public.log_likes (user_id);
revoke execute on function public.my_activity(int) from anon;
revoke execute on function public.unread_activity() from anon;

-- Trigger functions aren't for calling directly.
revoke execute on function public.enforce_invite() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- =====================================================================
-- LAST STEP: put your own email here and run this line.
-- insert into public.allowed_emails (email) values ('you@example.com');
-- =====================================================================

-- Performance: in every policy above, write is_member() and auth.uid() as
-- (select public.is_member()) and (select auth.uid()) so Postgres evaluates them once per query.

-- =====================================================================
-- Later additions (applied as migrations on the live project)
-- =====================================================================
-- Records not in Apple's catalogue: ids are mb_<MusicBrainz release group> or c_<random> (curator-added).
alter table public.albums add column if not exists source text not null default 'itunes';
alter table public.albums add column if not exists source_url text;
alter table public.albums add column if not exists added_by uuid references public.profiles(id) on delete set null;
alter table public.albums add column if not exists norm_key text;   -- squashed "artist|title", for duplicate checks
create index if not exists albums_norm_key_idx on public.albums (norm_key);

create table if not exists public.album_flags (
  id uuid primary key default gen_random_uuid(),
  album_id text not null references public.albums(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
-- Also on the live project: suggestions, mentions and curations tables, the 'covers' storage bucket,
-- and newer versions of my_activity / unread_activity. See the Supabase migrations list for exact SQL.

-- OG tag (first 50 curators), owned records and liner notes. Migration: og_owned_and_liner_notes.
-- profiles.member_no is set by a before-insert trigger (private.set_member_no) from member_no_seq;
-- profiles.og is generated as coalesce(member_no, 999999) <= 50.
-- listen_list.kind allows 'listen', 'vinyl', 'live', 'own'.
create table if not exists public.album_notes (
  album_id text primary key references public.albums(id) on delete cascade,
  found boolean not null default false,
  title text,
  url text,
  summary text,
  sections jsonb not null default '[]',
  facts jsonb not null default '{}',
  producers text[] not null default '{}',
  fetched_at timestamptz not null default now()
);

-- Scores, clashes, record of the week, gigs, pick skips, similar artists and quizzes: migration scores_clash_weekly_gigs_quiz.
-- logs.score is set by lib/score.ts and always sits within a quarter star of the rating (checked by the database).
-- public.ensure_rounds() sets up the crew clash and the record of the week when the last ones run out.

-- logs.tags: up to five theme ids from lib/themes.ts ("what got you?"). Migration: review_tags.

-- Invite links: migration invite_links. Three each, one friend per link; joining makes the inviter a selector.

-- Badges: migration badges. user_badges is filled only by public.refresh_badges(); profiles.resident is recomputed by it. Admins are left out.
-- profiles.vip is the super user badge, given by hand with public.set_super(). Migration: super_user_badge.

-- logs.quiet: kept off the home feed only. Migration: quiet_reviews.
