import Link from "next/link";
import type { FeedLog } from "@/lib/types";
import type { Moment } from "@/lib/feed";
import { points } from "@/lib/score";
import { timeAgo } from "@/lib/time";
import { Avatar } from "./Avatar";
import { Cover } from "./Cover";
import { OG } from "./OG";

export function MomentCard({ m }: { m: Moment }) {
  return (
    <Link href={m.href} className="mx-4 mb-3 flex gap-3 rounded-3xl bg-panel p-4">
      {m.who ? (
        <Avatar name={m.who.display_name} hue={m.who.hue} size={34} />
      ) : (
        <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-paper text-sm text-ink" aria-hidden>
          v
        </span>
      )}
      <span className="min-w-0 flex-1 text-[15px] leading-snug">
        {m.who && (
          <>
            <span className="font-semibold">{m.who.display_name}</span>
            <OG on={m.who.og} resident={m.who.resident} vip={m.who.vip} />{" "}
          </>
        )}
        <span className={m.who ? "text-paper/80" : "font-semibold"}>{m.text}</span>
        {m.quote && <span className="mt-1 line-clamp-3 block">{m.quote}</span>}
        <span className="mt-1 block text-sm text-mute">
          {timeAgo(m.at)} · <span className="text-paper underline decoration-line underline-offset-4">{m.go}</span>
        </span>
      </span>
    </Link>
  );
}

/** Several quick ratings in a row, as one card. */
export function StackCard({ logs }: { logs: FeedLog[] }) {
  const p = logs[0].profiles;
  return (
    <article className="mx-4 mb-3 rounded-3xl bg-panel pb-4 pt-4">
      <p className="flex items-center gap-2.5 px-4 text-[15px]">
        <Link href={`/u/${p.username}`}>
          <Avatar name={p.display_name} hue={p.hue} size={34} />
        </Link>
        <span className="leading-tight">
          <Link href={`/u/${p.username}`} className="font-semibold">
            {p.display_name}
          </Link>
          <OG on={p.og} resident={p.resident} vip={p.vip} /> <span className="text-mute">put {logs.length} records on the shelf</span>
          <span className="block text-xs text-mute">{timeAgo(logs[0].created_at)}</span>
        </span>
      </p>
      <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto px-4">
        {logs.map((l) => (
          <Link key={l.id} href={`/review/${l.id}`} className="w-[92px] shrink-0">
            <Cover album={l.albums} thumb />
            <span className="mt-1.5 block truncate text-xs">{l.albums.title}</span>
            <span className="block text-xs tabular-nums text-mute">{l.rating != null ? `★ ${points(l)!.toFixed(2)}` : "loved"}</span>
          </Link>
        ))}
      </div>
    </article>
  );
}
