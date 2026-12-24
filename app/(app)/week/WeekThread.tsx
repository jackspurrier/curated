"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteWeeklyPost, postWeekly } from "@/app/play";
import { Avatar } from "@/components/Avatar";
import { MentionField, RichText } from "@/components/Mentions";
import { OG } from "@/components/OG";
import { timeAgo } from "@/lib/time";

export type Post = { id: string; user_id: string; body: string; created_at: string; profiles: { username: string; display_name: string; hue: number; og?: boolean; resident?: boolean; vip?: boolean; } };

export function WeekThread({ week, posts, meId }: { week: string; posts: Post[]; meId: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <section className="mt-8 px-5">
      <h2 className="font-display text-[22px]">the thread</h2>
      {posts.length === 0 && <p className="mt-1 text-sm text-mute">First listen, tenth listen, all welcome. What did you hear?</p>}
      <ul className="mt-2">
        {posts.map((p) => (
          <li key={p.id} className="flex gap-3 py-2.5">
            <Link href={`/u/${p.profiles.username}`}>
              <Avatar name={p.profiles.display_name} hue={p.profiles.hue} size={32} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-medium">{p.profiles.display_name}</span>
                <OG on={p.profiles.og} resident={p.profiles.resident} vip={p.profiles.vip} /> <span className="text-mute">{timeAgo(p.created_at)}</span>
                {p.user_id === meId && (
                  <button onClick={() => start(async () => (await deleteWeeklyPost(p.id), router.refresh()))} className="ml-2 py-1 text-mute underline underline-offset-2">
                    delete
                  </button>
                )}
              </p>
              <RichText text={p.body} className="whitespace-pre-line text-[15px] leading-snug" />
            </div>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setError("");
          start(async () => {
            const r = await postWeekly(week, text);
            if ("error" in r && r.error) return setError(r.error);
            setText("");
            router.refresh();
          });
        }}
      >
        <MentionField pop="up" value={text} onChange={setText} placeholder="Say something" className="h-12 w-full rounded-full border border-line bg-panel px-5 focus:border-paper focus:outline-none" />
        <button disabled={busy || !text.trim()} className="h-12 shrink-0 rounded-full bg-paper px-5 font-medium text-ink disabled:opacity-40">
          Send
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-coral">{error}</p>}
    </section>
  );
}
