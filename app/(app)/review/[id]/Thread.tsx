"use client";

import { Portal } from "@/components/Portal";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Comment } from "@/lib/types";
import { addComment, deleteComment } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { OG } from "@/components/OG";
import { MentionField, RichText } from "@/components/Mentions";
import { ReportSheet } from "@/components/ReportSheet";
import { Reactions } from "@/components/Reactions";
import { timeAgo } from "@/lib/time";

export function Thread({
  logId,
  meId,
  initial,
  authorName,
  mine,
}: {
  logId: string;
  meId: string;
  initial: Comment[];
  authorName: string;
  mine: boolean;
}) {
  const [comments, setComments] = useState(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [reporting, setReporting] = useState<Comment | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => setComments(initial), [initial]);

  // Grow the box with what's typed, up to a few lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  }, [text]);

  function send(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError("");
    start(async () => {
      const res = await addComment(logId, body);
      if (res.error) return setError(res.error);
      setComments((c) => [...c, res.comment as Comment]);
      setText("");
      setTimeout(() => end.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 50);
    });
  }

  return (
    <section className="border-t border-line/60 pb-40">
      <h2 className="px-5 pt-5 text-sm font-semibold text-mute">
        {comments.length ? `${comments.length} ${comments.length === 1 ? "reply" : "replies"}` : "Replies"}
      </h2>

      {comments.length === 0 && (
        <p className="px-5 pt-3 text-paper/70">
          {mine ? "No replies yet. Share it with curators to start the conversation." : `Be the first to reply to ${authorName}.`}
        </p>
      )}

      <ul className="mt-2">
        {comments.map((c) => (
          <li key={c.id} className="flex gap-3 px-5 py-3">
            <Link href={`/u/${c.profiles.username}`} className="shrink-0 pt-0.5">
              <Avatar name={c.profiles.display_name} hue={c.profiles.hue} size={32} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <Link href={`/u/${c.profiles.username}`} className="font-semibold">
                  {c.profiles.display_name}
                </Link>
                <OG on={c.profiles.og} resident={c.profiles.resident} vip={c.profiles.vip} />
                <span className="text-mute"> · {timeAgo(c.created_at)}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-line text-[15px] leading-snug text-paper/90">
                <RichText text={c.body} />
              </p>
              <div className="mt-1.5">
                <Reactions commentId={c.id} reactions={c.comment_reactions ?? []} meId={meId} size="sm" />
              </div>
            </div>
            {c.user_id !== meId && (
              <button aria-label={`Report reply from ${c.profiles.display_name}`} onClick={() => setReporting(c)} className="h-8 w-8 shrink-0 text-mute">
                ···
              </button>
            )}
            {c.user_id === meId && (
              <button
                aria-label="Delete reply"
                onClick={() =>
                  start(async () => {
                    setComments((all) => all.filter((x) => x.id !== c.id));
                    await deleteComment(c.id, logId);
                  })
                }
                className="h-8 w-8 shrink-0 text-sm text-mute"
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      <div ref={end} />

      <form
        onSubmit={send}
        style={{ bottom: "calc(env(safe-area-inset-bottom) + 66px)" }}
        className="fixed inset-x-0 z-30 border-t border-line/70 bg-ink/95 px-4 py-2 backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-xl items-end gap-2">
          <label htmlFor="reply" className="sr-only">
            Reply
          </label>
          <MentionField
            multiline
            pop="up"
            id="reply"
            ref={box as React.Ref<HTMLTextAreaElement | HTMLInputElement>}
            rows={1}
            value={text}
            onChange={setText}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={mine ? "Add to the conversation… (@ to tag)" : `Reply to ${authorName}… (@ to tag)`}
            className="max-h-36 min-h-[44px] w-full resize-none rounded-2xl border border-line bg-panel px-4 py-2.5 leading-snug focus:border-gold focus:outline-none"
          />
          <button
            disabled={pending || !text.trim()}
            className="h-11 rounded-full bg-gold px-5 font-semibold text-ink transition disabled:opacity-40"
          >
            Send
          </button>
        </div>
        {error && <p className="mx-auto max-w-xl pt-1 text-sm text-coral">{error}</p>}
      </form>
      {reporting && (
        <Portal><ReportSheet what={`${reporting.profiles.display_name}'s reply`} targetUser={reporting.user_id} logId={logId} commentId={reporting.id} onClose={() => setReporting(null)} /></Portal>
      )}
    </section>
  );
}
