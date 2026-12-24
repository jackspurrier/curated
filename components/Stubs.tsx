import Link from "next/link";
import { nice } from "@/lib/week";
import { Stars } from "./Stars";

export type Stub = { status: "went" | "going" | "want"; rating: number | null; review: string; best_song: string; company?: string[]; gigs: { id: string; artist: string; venue: string; city: string; on_date: string } };

/** Nights out, kept as ticket stubs. */
export function Stubs({ rows, isMe }: { rows: Stub[]; isMe: boolean }) {
  if (!rows.length && !isMe) return null;
  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between px-5">
        <h2 className="font-display text-[22px]">ticket stubs</h2>
        <Link href="/gigs" className="py-1 text-sm text-mute">
          {isMe ? "add a gig" : "all gigs"} →
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="mt-1 px-5 text-sm text-mute">Seen someone live? Add the night, rate it, and the stub goes here.</p>
      ) : (
        <div className="no-scrollbar mt-3 flex snap-x scroll-pl-5 gap-3 overflow-x-auto px-5 pb-1">
          {rows.map((r) => (
            <Link key={r.gigs.id} href={`/gigs/${r.gigs.id}`} className="flex w-[250px] shrink-0 snap-start overflow-hidden rounded-xl bg-panel">
              <span className="min-w-0 flex-1 p-3.5">
                <span className="block truncate font-display text-[19px] leading-tight">{r.gigs.artist}</span>
                <span className="mt-0.5 block truncate text-sm text-mute">{[r.gigs.venue, r.gigs.city].filter(Boolean).join(", ")}</span>
                {!!r.company?.length && <span className="block truncate text-sm text-mute">with {r.company.join(", ")}</span>}
                <span className="mt-3 block h-4">{r.status === "going" ? <span className="text-sm">going</span> : <Stars value={r.rating ? Number(r.rating) : null} size={14} />}</span>
              </span>
              <span className="flex w-[58px] shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-ink text-center">
                <span className="font-display text-[22px] leading-none tabular-nums">{nice(r.gigs.on_date, { day: "numeric" })}</span>
                <span className="mt-1 text-xs text-mute">{nice(r.gigs.on_date, { month: "short" })}</span>
                <span className="text-xs text-mute">{r.gigs.on_date.slice(0, 4)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
