import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/supabase/server";
import type { Comment, FeedLog } from "@/lib/types";
import { Cover } from "@/components/Cover";
import { Score } from "@/components/Stars";
import { Avatar } from "@/components/Avatar";
import { BackButton } from "@/components/BackButton";
import { ShareButton } from "@/components/ShareButton";
import { Reactions } from "@/components/Reactions";
import { Thread } from "./Thread";
import { LogMenu } from "@/components/LogMenu";
import { RichText } from "@/components/Mentions";
import { SuggestButton } from "@/components/SuggestButton";
import { SaveMenu } from "@/components/SaveMenu";
import { Tags } from "@/components/Tags";
import { Medals } from "@/components/Medals";
import { OG } from "@/components/OG";

export const dynamic = "force-dynamic";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getMe();
  const [{ data: log }, { data: comments }] = await Promise.all([
    supabase.from("logs").select("*, profiles!logs_user_id_fkey(username, display_name, hue, og, resident, vip), albums(*), log_likes(user_id, emoji, profiles!log_likes_user_id_fkey(display_name))").eq("id", id).maybeSingle(),
    supabase.from("log_comments").select("*, profiles!log_comments_user_id_fkey(username, display_name, hue, og, resident, vip), comment_reactions(user_id, emoji, profiles!comment_reactions_user_id_fkey(display_name))").eq("log_id", id).order("created_at"),
  ]);
  if (!log || !profile) notFound();
  const l = log as FeedLog;
  const rating = l.rating != null ? Number(l.rating) : null;
  const mine = l.user_id === profile.id;
  const date = new Date(l.listened_on + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  const shareText = `${l.profiles.display_name} on ${l.albums.title} by ${l.albums.artist}${rating ? ` (${Number(l.score ?? rating).toFixed(2)}★)` : ""}${
    l.review ? `: "${l.review.length > 120 ? l.review.slice(0, 117) + "…" : l.review}"` : ""
  }`;

  return (
    <main>
      <section className="relative overflow-hidden">
        {l.albums.artwork_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.albums.artwork_url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-25 blur-3xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-ink/30 via-ink/70 to-ink" />
        <div className="safe-top relative px-5 pb-5">
          <div className="flex items-center justify-between">
            <BackButton />
            <div className="flex items-center gap-2">
              <ShareButton title={`${l.albums.title}: ${l.profiles.display_name}'s review`} text={shareText} />
              <div className="mt-3 rounded-full bg-panel/80 backdrop-blur">
                <LogMenu log={l} album={l.albums} afterDelete="/" mine={mine} />
              </div>
            </div>
          </div>

          <Link href={`/u/${l.profiles.username}`} className="mt-4 flex items-center gap-2.5">
            <Avatar name={l.profiles.display_name} hue={l.profiles.hue} size={36} />
            <span>
              <span className="block font-semibold leading-tight">
                {l.profiles.display_name}
                <OG on={l.profiles.og} resident={l.profiles.resident} vip={l.profiles.vip} />
              </span>
              <span className="block text-xs text-mute">
                {l.relisten ? "Relistened" : "Listened"} {date}
              </span>
            </span>
          </Link>

          <div className="mt-5 flex gap-4">
            <Link href={`/album/${l.album_id}`} className="w-[112px] shrink-0">
              <Cover album={l.albums} rounded="rounded-lg" className="shadow-[0_18px_36px_-16px_rgba(0,0,0,.35)]" />
            </Link>
            <div className="min-w-0 flex-1 pt-1">
              <Link href={`/album/${l.album_id}`} className="block font-display text-[28px] leading-[1.05]">
                {l.albums.title}
              </Link>
              {l.albums.artist_id ? (
                <Link href={`/artist/${l.albums.artist_id}`} className="mt-1 block truncate text-paper/80">
                  {l.albums.artist}
                </Link>
              ) : (
                <p className="mt-1 truncate text-paper/80">{l.albums.artist}</p>
              )}
              <p className="text-sm text-mute">{[l.albums.kind, l.albums.year].filter(Boolean).join(" · ")}</p>
              <div className="mt-2 flex items-center gap-2">
                <Score log={l} size={20} />
                {l.loved && <span className="text-coral">♥</span>}
              </div>
            </div>
          </div>

          {l.review ? (
            <p className="mt-5 whitespace-pre-line text-[17px] leading-relaxed text-paper">
              <RichText text={l.review} />
            </p>
          ) : (
            <p className="mt-5 text-mute">No written review, just a rating.</p>
          )}

          <Tags tags={l.tags} className="mt-4" />
          <Medals tracks={l.top_tracks} className="mt-4 text-[15px]" />

          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Reactions logId={l.id} reactions={l.log_likes} meId={profile.id} />
              <SaveMenu small albumId={l.album_id} title={l.albums.title} artist={l.albums.artist} />
            </div>
            <div className="mt-3">
              <SuggestButton album={l.albums} meId={profile.id} label="put them on" />
            </div>
          </div>
        </div>
      </section>

      <Thread logId={l.id} meId={profile.id} initial={(comments ?? []) as Comment[]} authorName={l.profiles.display_name} mine={mine} />
    </main>
  );
}
