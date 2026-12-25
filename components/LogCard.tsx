"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Comment, FeedLog } from "@/lib/types";
import { addComment } from "@/app/actions";
import { Cover } from "./Cover";
import { Score } from "./Stars";
import { Avatar } from "./Avatar";
import { Reactions } from "./Reactions";
import { ShareButton } from "./ShareButton";
import { LogMenu } from "./LogMenu";
import { OG } from "./OG";
import { Tags } from "./Tags";
import { Medals } from "./Medals";
import { SaveMenu } from "./SaveMenu";
import { MentionField, RichText } from "./Mentions";
import { timeAgo } from "@/lib/time";

function verb(log: FeedLog) {
  if (log.review) return log.relisten ? "revisited" : "reviewed";
  if (log.loved) return "loved";
  if (log.rating) return "rated";
  return log.relisten ? "relistened to" : "listened to";
}

/**
 * A friend's log as a conversation starter: who, what, how they felt,
 * reactions, the latest replies, and a box to join in without leaving the feed.
 */
export function LogCard({ log, meId, showUser = true, curated = false }: { log: FeedLog; meId: string; showUser?: boolean; curated?: boolean }) {
  const total = log.log_comments?.[0]?.count ?? log.replies?.length ?? 0;
  const [replies, setReplies] = useState<Comment[]>(log.replies ?? []);
  const [count, setCount] = useState(total);
  const href = `/review/${log.id}`;
  const mine = log.user_id === meId;
  const rating = log.rating != null ? Number(log.rating) : null;

  return (
    <article className={`mx-4 mb-3 rounded-3xl bg-panel ${curated ? "ring-[1.5px] ring-paper" : ""}`}>
      <div className="px-4 pt-4">
        {showUser ? (
          <div className="flex items-center gap-2.5">
            <Link href={`/u/${log.profiles.username}`} className="shrink-0">
              <Avatar name={log.profiles.display_name} hue={log.profiles.hue} size={34} />
            </Link>
            <p className="min-w-0 flex-1 text-[15px] leading-tight">
              <Link href={`/u/${log.profiles.username}`} className="font-semibold">
                {log.profiles.display_name}
              </Link>
              <OG on={log.profiles.og} resident={log.profiles.resident} vip={log.profiles.vip} />{" "}
              <span className="text-mute">{verb(log)}</span>
              {curated && (
                <span className="ml-1.5 inline-block rounded-full bg-paper px-1.5 py-px align-[2px] text-[10px] font-medium text-ink">selector</span>
              )}
              <span className="block text-xs text-mute">
                {timeAgo(log.created_at)}
                {mine && log.quiet && " · off the cypher"}
              </span>
            </p>
            {log.loved && <span className="text-lg" aria-label="Loved">❤️</span>}
            <LogMenu log={log} album={log.albums} mine={mine} />
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="text-xs text-mute">
              {new Date(log.listened_on + "T12:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
              {log.relisten && " · relisten"}
              {mine && log.quiet && " · off the cypher"}
            </p>
            {mine && <LogMenu log={log} album={log.albums} />}
          </div>
        )}

        <Link href={href} className="mt-3 flex gap-3.5 transition active:opacity-80">
          <Cover album={log.albums} className="w-[76px] shrink-0 shadow-lg" thumb />
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="line-clamp-2 font-display text-[22px] leading-[1.1]">{log.albums.title}</p>
            <p className="truncate text-sm text-mute">
              {log.albums.artist}
              {log.albums.kind === "EP" && <span className="ml-1.5 rounded bg-line px-1 py-px text-[10px] font-semibold text-paper/80">EP</span>}
            </p>
            {rating ? (
              <div className="mt-1.5">
                <Score log={log} size={15} />
              </div>
            ) : null}
            {(log.season || log.city) && <p className="mt-1 text-xs text-mute">{[log.season, log.city].filter(Boolean).join(" · ")}</p>}
          </div>
        </Link>

        {log.review && (
          <Link href={href} className="mt-3 block rounded-2xl rounded-tl-md bg-ink/60 px-4 py-3">
            <p className="line-clamp-6 whitespace-pre-line text-[15px] leading-snug text-paper/95">
              <RichText text={log.review} />
            </p>
          </Link>
        )}

        <Tags tags={log.tags} className="mt-3" />
        <Medals tracks={log.top_tracks} className="mt-2.5 px-1" />

        <div className="mt-3 flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Reactions logId={log.id} reactions={log.log_likes} meId={meId} />
            <SaveMenu small albumId={log.album_id} title={log.albums.title} artist={log.albums.artist} />
          </div>
          <ShareButton
            compact
            title={`${log.albums.title}: ${log.profiles.display_name}'s review`}
            text={`${log.profiles.display_name} on ${log.albums.title} by ${log.albums.artist}`}
            url={href}
            label="Share review"
          />
        </div>
      </div>

      <Replies
        logId={log.id}
        href={href}
        replies={replies}
        total={count}
        authorName={mine ? null : log.profiles.display_name}
        onSent={(c) => {
          setReplies((r) => [...r, c].slice(-3));
          setCount((n) => n + 1);
        }}
      />
    </article>
  );
}

function Replies({
  logId,
  href,
  replies,
  total,
  authorName,
  onSent,
}: {
  logId: string;
  href: string;
  replies: Comment[];
  total: number;
  authorName: string | null;
  onSent: (c: Comment) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  const hidden = total - replies.length;

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError("");
    start(async () => {
      const res = await addComment(logId, body);
      if (res.error) return setError(res.error);
      onSent(res.comment as Comment);
      setText("");
      router.refresh();
    });
  }

  return (
    <div className="mt-3 rounded-b-3xl border-t border-line/60 bg-ink/25 px-4 pb-3 pt-2">
      {hidden > 0 && (
        <Link href={href} className="block py-1.5 text-sm font-medium text-gold">
          View all {total} replies
        </Link>
      )}
      {replies.map((c) => (
        <div key={c.id} className="flex gap-2.5 py-1.5">
          <Avatar name={c.profiles.display_name} hue={c.profiles.hue} size={24} />
          <p className="min-w-0 flex-1 text-[14px] leading-snug">
            <span className="font-semibold">{c.profiles.display_name}</span>
            <OG on={c.profiles.og} resident={c.profiles.resident} vip={c.profiles.vip} />{" "}
            <RichText className="text-paper/85" text={c.body.length > 220 ? c.body.slice(0, 217) + "…" : c.body} />
            <span className="ml-1.5 text-xs text-mute">{timeAgo(c.created_at)}</span>
          </p>
        </div>
      ))}

      {open ? (
        <form onSubmit={send} className="mt-1.5 flex items-center gap-2">
          <label htmlFor={`r-${logId}`} className="sr-only">
            Reply
          </label>
          <MentionField
            id={`r-${logId}`}
            autoFocus
            value={text}
            onChange={setText}
            placeholder={authorName ? `Reply to ${authorName}…` : "Add to the conversation…"}
            className="h-10 w-full rounded-full border border-line bg-ink px-4 text-[15px] focus:border-gold focus:outline-none"
          />
          <button disabled={pending || !text.trim()} className="h-10 rounded-full bg-gold px-4 text-sm font-semibold text-ink disabled:opacity-40">
            {pending ? "…" : "Send"}
          </button>
        </form>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="mt-1 flex h-10 w-full items-center rounded-full border border-line/80 px-4 text-left text-[15px] text-mute"
        >
          {total === 0 ? (authorName ? `Start a conversation with ${authorName}…` : "Waiting on replies. Share it?") : "Reply…"}
        </button>
      )}
      {error && <p className="pt-1 text-sm text-coral">{error}</p>}
    </div>
  );
}
